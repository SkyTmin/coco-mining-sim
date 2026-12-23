--!strict
--!native
-- Проигрыватель живой картины. local art = require(папка.Player).mount(imageLabel, папка)
-- art.live = false — замереть (картину никто не видит), art.tap() — касание, art.destroy() — убрать.
-- Roblox обновляет одну такую картинку за кадр экрана, поэтому очередь на всех одна: держи живыми две-три ближние.
local AssetService = game:GetService("AssetService")
local EncodingService = game:GetService("EncodingService")
local RunService = game:GetService("RunService")

local FADE = 8 -- кадров на рассыпание между кусками: трава и облака на стыке не прыгают
local BAYER = { 0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5 }
-- порядок потоков в куске и места в таблице догадок те же, что пишет codec.ts
local MASKS, RANKS, LITS, PAST = 32, 32, 16, 4
local HEAD, GAP, KIND, MX, MY, OLD, MASK = 1, 2, 3, 4, 5, 6, 6
local RANK = MASK + MASKS
local LIT = RANK + RANKS
local SLOTS = 131072
local GUESS, GROUP = SLOTS * 4, SLOTS * 12
local MASK_OF, LIT_OF = SLOTS * 13, SLOTS * 13 + 256

export type Art = { live: boolean, tap: () -> (), destroy: () -> () }
type Chunk = { n: number, d: { string } }
type Take = { tap: boolean, name: string, chunks: { Chunk } }
type State = { due: number, fps: number, art: Art, draw: () -> () }
-- лента: что распаковано, где читаем, прошлые кадры (past[1] — последний). У фона прошлого нет: он правится на месте
type Reel = { chunks: { Chunk }, c: number, left: number, from: { buffer }, at: { number }, run: { number }, sym: { number }, past: { buffer } }

local queue: { State } = {}
local ticking: RBXScriptConnection? = nil

local function pump()
	local now, pick = os.clock(), nil :: State?
	for _, s in queue do
		if s.art.live and s.due <= now and (pick == nil or s.due < pick.due) then
			pick = s
		end
	end
	if pick then
		-- отстали больше чем на четверть секунды — не догоняем рывком
		pick.due = math.max(pick.due + 1 / pick.fps, now - 0.25)
		pick.draw()
	end
end

local Player = {}

function Player.mount(label: ImageLabel, folder: Instance): Art?
	local info = (require :: any)(folder:FindFirstChild("Info"))
	local data = folder:FindFirstChild("Data") :: Instance
	local w: number, h: number, takes: { Take } = info.w, info.h, info.takes
	local size, count = Vector2.new(w, h), w * h
	local image = AssetService:CreateEditableImage({ Size = size })
	if image == nil then
		return nil -- у телефона кончилась память под такие картинки: пусть висит обложка
	end
	label.ImageContent = Content.fromObject(image)
	label.ResampleMode = Enum.ResamplerMode.Pixelated

	local function load(names: { string }): buffer
		local text = table.create(#names)
		for i, name in names do
			text[i] = (require :: any)(data:FindFirstChild(name))
		end
		return EncodingService:Base64Decode(buffer.fromstring(table.concat(text)))
	end
	local function unzip(b: buffer): buffer
		return EncodingService:DecompressBuffer(b, Enum.CompressionAlgorithm.Zstd)
	end
	local function reel(chunks: { Chunk }, past: { buffer }): Reel
		return { chunks = chunks, c = 0, left = 0, from = {}, at = {}, run = {}, sym = {}, past = past }
	end
	local function blank(n: number): { buffer }
		local out = table.create(n)
		for i = 1, n do
			out[i] = buffer.create(count)
		end
		return out
	end

	local palette = EncodingService:Base64Decode(buffer.fromstring(info.palette))
	local bright = buffer.create(1024) -- та же палитра, засвеченная вспышкой
	local guess = unzip(load(info.tables))
	local out = buffer.create(count * 4)
	local now, held = buffer.create(count), buffer.create(count) -- кадр целиком; чем кончился прошлый кусок
	local wide = math.ceil(w / 8)
	local above = buffer.create(wide) -- нижние ряды карт поправок у кубиков выше
	local below = buffer.create(wide)
	local rng = Random.new()
	local last, beat, fade, wantTap = 0, 0, 0, false
	local whole = true -- следующий кадр рисовать целиком
	-- фон: круг записан один раз, на первом круге запоминаем, какие точки меняет каждый его кадр
	local turns: number = info.loopFrames
	local backs, grounds, news = {} :: { Reel }, blank(#info.loops), {} :: { { buffer } }
	for k, chunks in info.loops do
		backs[k], news[k] = reel(chunks, { grounds[k] }), {}
	end
	local scene = 1 -- какой фон виден
	local list = buffer.create(count * 4)

	local function choose(): number
		local tap, pool = wantTap, {}
		wantTap = false
		for i, t in takes do
			if t.tap == tap and i ~= last then
				table.insert(pool, i)
			end
		end
		if #pool == 0 then -- кусок всего один или касание не записано
			for i, t in takes do
				if not t.tap then
					table.insert(pool, i)
				end
			end
		end
		return pool[rng:NextInteger(1, #pool)]
	end

	-- пора — распаковать следующий кусок ленты
	local function open(r: Reel)
		if r.left == 0 then
			r.c += 1
			local pack, at = load(r.chunks[r.c].d), 0
			r.left = r.chunks[r.c].n
			local streams = LIT + LITS
			at = streams * 4
			for i = 1, streams do
				local n = buffer.readu32(pack, i * 4 - 4)
				if n > 0 then
					local part = buffer.create(n)
					buffer.copy(part, 0, pack, at, n)
					r.from[i] = unzip(part)
					at += n
				end
				r.at[i], r.run[i], r.sym[i] = 0, 0, 0
			end
		end
	end

	-- следующий кадр ленты. back — фон под героем (тогда новые точки сразу красятся в out), без него пишем перемены в list
	local function step(r: Reel, back: buffer?): number
		open(r)
		r.left -= 1
		local from, pos, run, sym, past = r.from, r.at, r.run, r.sym, r.past
		-- своё имя внутри функции Luau читает быстрее, а точек здесь десять тысяч на кадр
		local tab, pal, screen, width, under, note = guess, palette, out, w, back or list, back == nil
		local G = past[#past]
		if #past > 1 then
			buffer.copy(G, 0, past[1])
		end
		local blocks = buffer.readu16(from[HEAD], pos[HEAD] + 4)
		pos[HEAD] += 6
		local gaps, kinds = from[GAP], from[KIND]
		local gapAt, kindAt, moveAt = pos[GAP], pos[KIND], pos[MX]
		local b, dx, dy, old, total = -1, 0, 0, 1, 0
		local line = 0 -- в каком ряду кубиков мы сейчас
		buffer.fill(above, 0, 0)
		buffer.fill(below, 0, 0)
		for _ = 1, blocks do
			local gap = buffer.readu8(gaps, gapAt)
			gapAt += 1
			while gap == 255 do
				b += 255
				gap = buffer.readu8(gaps, gapAt)
				gapAt += 1
			end
			b += gap + 1
			local by = b // wide
			local bx = b - by * wide
			if by ~= line then
				above, below = below, above
				buffer.fill(below, 0, 0)
				if by ~= line + 1 then
					buffer.fill(above, 0, 0)
				end
				line = by
			end
			local x0, y0 = bx * 8, by * 8
			local y1, narrow = math.min(h, y0 + 8) - 1, x0 + 8 > w
			local kind = buffer.readu8(kinds, kindAt)
			kindAt += 1
			local moved = kind % 4 > 0
			if moved then
				if kind % 4 == 1 then
					dx, dy = buffer.readi8(from[MX], moveAt), buffer.readi8(from[MY], moveAt)
					old = buffer.readu8(from[OLD], moveAt) + 1
					moveAt += 1
				end
				local P, shift = past[old], dy * w + dx
				for y = y0, y1 do
					local i = y * w + x0
					buffer.writeu32(G, i, buffer.readu32(P, i + shift))
					if not narrow then
						buffer.writeu32(G, i + 4, buffer.readu32(P, i + shift + 4))
					end
				end
			end
			if kind > 3 then
				local up = buffer.readu8(above, bx)
				for y = y0, y1 do
					local lane = MASK + 1 + buffer.readu8(guess, MASK_OF + up)
					local bits = buffer.readu8(from[lane], pos[lane])
					pos[lane] += 1
					up = bits
					local rowEdge = y * width
					local row = rowEdge + x0
					while bits > 0 do
						local x = bit32.countrz(bits)
						bits = bit32.band(bits, bits - 1)
						local i = row + x
						local was = buffer.readu8(G, i)
						local near = (if i > rowEdge then buffer.readu8(G, i - 1) else 0) + (if y > 0 then buffer.readu8(G, i - width) * 256 else 0)
						-- строка таблицы: по трём соседям, иначе по двум, иначе по одному. Ключи сдвинуты на единицу: ноль — пусто
						local key = was + near * 256 + 1
						local s = bit32.band(key * 40503 + bit32.rshift(key, 9), 0x1FFFF)
						local k = buffer.readu32(tab, s * 4)
						if k ~= key then
							local tries = 1
							while k ~= key do
								if k ~= 0 then
									s = bit32.band(s + 1, 0x1FFFF)
								elseif tries < 3 then
									key = if tries == 1 then 0x1000001 + near else 0x2000001 + was
									tries += 1
									s = bit32.band(key * 40503 + bit32.rshift(key, 9), 0x1FFFF)
								else
									s = -1
									break
								end
								k = buffer.readu32(tab, s * 4)
							end
						end
						local rank = 8
						if s >= 0 then
							-- в байте: сколько раз подряд угадано с первого раза и чем это кончилось
							local g = RANK + 1 + buffer.readu8(tab, GROUP + s)
							local luck = run[g]
							if luck == 0 then
								rank = sym[g]
								sym[g] = 0
								while rank == 0 do
									local v = buffer.readu8(from[g], pos[g])
									pos[g] += 1
									luck = v // 8
									if v < 248 then
										if luck == 0 then
											rank = v % 8 + 1
										else
											sym[g] = v % 8 + 1
										end
									end
									if luck > 0 then
										break
									end
								end
							else
								rank = 0
							end
							if rank == 0 then
								run[g] = luck - 1
							end
						end
						local color
						if rank < 8 then
							color = buffer.readu8(tab, GUESS + rank * SLOTS + s)
						else
							local l = LIT + 1 + buffer.readu8(tab, LIT_OF + was)
							color = buffer.readu8(from[l], pos[l])
							pos[l] += 1
						end
						buffer.writeu8(G, i, color)
						if note then
							buffer.writeu32(list, total * 4, i + color * 0x1000000)
							total += 1
						elseif not moved then
							buffer.writeu32(screen, i * 4, buffer.readu32(pal, (if color == 0 then buffer.readu8(under, i) else color) * 4))
						end
					end
				end
				buffer.writeu8(below, bx, up)
			end
			if moved and back then
				for y = y0, y1 do
					for i = y * width + x0, y * width + (if narrow then x0 else x0 + 4), 4 do
						local four, at = buffer.readu32(G, i), i * 4
						local p1, p2, p3, p4 = bit32.band(four, 255), bit32.extract(four, 8, 8), bit32.extract(four, 16, 8), bit32.rshift(four, 24)
						if p1 == 0 then
							p1 = buffer.readu8(under, i)
						end
						if p2 == 0 then
							p2 = buffer.readu8(under, i + 1)
						end
						if p3 == 0 then
							p3 = buffer.readu8(under, i + 2)
						end
						if p4 == 0 then
							p4 = buffer.readu8(under, i + 3)
						end
						buffer.writeu32(screen, at, buffer.readu32(pal, p1 * 4))
						buffer.writeu32(screen, at + 4, buffer.readu32(pal, p2 * 4))
						buffer.writeu32(screen, at + 8, buffer.readu32(pal, p3 * 4))
						buffer.writeu32(screen, at + 12, buffer.readu32(pal, p4 * 4))
					end
				end
			end
		end
		pos[GAP], pos[KIND], pos[MX] = gapAt, kindAt, moveAt
		if #past > 1 then
			table.insert(past, 1, table.remove(past) :: buffer)
		end
		return total
	end
	-- фон делает шаг; точки, которых герой не закрывает, сразу на экран
	local function turn(over: buffer)
		if beat > 1 and turns == 1 then
			return
		end
		local i = if beat > 1 then (beat - 2) % turns + 2 else 1
		for k, r in backs do
			local new = news[k][i]
			if new == nil then
				new = buffer.create(step(r) * 4)
				buffer.copy(new, 0, list, 0, buffer.len(new))
				news[k][i] = new
			elseif i > 1 then
				local ground = grounds[k]
				for at = 0, buffer.len(new) - 4, 4 do
					local v = buffer.readu32(new, at)
					buffer.writeu8(ground, bit32.band(v, 0xFFFFFF), bit32.rshift(v, 24))
				end
			end
			if k == scene and not whole then
				for at = 0, buffer.len(new) - 4, 4 do
					local v = buffer.readu32(new, at)
					local p = bit32.band(v, 0xFFFFFF)
					if buffer.readu8(over, p) == 0 then
						buffer.writeu32(out, p * 4, buffer.readu32(palette, bit32.rshift(v, 24) * 4))
					end
				end
			end
		end
	end
	-- кадр целиком: где у героя ноль, там виден фон
	local function merge(to: buffer, top: buffer, back: buffer)
		for i = 0, count - 4, 4 do
			local four = buffer.readu32(top, i)
			if four == 0 then
				four = buffer.readu32(back, i)
			elseif
				bit32.band(four, 255) == 0
				or bit32.band(four, 0xFF00) == 0
				or bit32.band(four, 0xFF0000) == 0
				or four < 0x1000000
			then
				local under = buffer.readu32(back, i)
				for shift = 0, 24, 8 do
					if bit32.extract(four, shift, 8) == 0 then
						four = bit32.bor(four, bit32.lshift(bit32.extract(under, shift, 8), shift))
					end
				end
			end
			buffer.writeu32(to, i, four)
		end
	end

	last = choose()
	local hero = reel(takes[last].chunks, blank(PAST + 1))
	local function draw()
		if hero.left == 0 and hero.c == #hero.chunks then
			merge(held, hero.past[1], grounds[scene])
			last = choose()
			fade, whole = FADE, true
			for _, b in hero.past do
				buffer.fill(b, 0, 0)
			end
			hero = reel(takes[last].chunks, hero.past)
		end
		beat += 1
		turn(hero.past[1])
		open(hero)
		local heads, at = hero.from[HEAD], hero.at[HEAD]
		local k, dx, dy, flash =
			buffer.readu8(heads, at) + 1,
			buffer.readu8(heads, at + 1) - 128,
			buffer.readu8(heads, at + 2) - 128,
			buffer.readu8(heads, at + 3)
		if k ~= scene then
			scene, whole = k, true
		end
		step(hero, grounds[scene])
		local shaken = dx ~= 0 or dy ~= 0
		local plain = fade == 0 and flash == 0 and not shaken
		if whole or not plain then
			merge(now, hero.past[1], grounds[scene])
		end
		local pal = palette
		if flash > 0 then
			local light = flash / 255
			for i = 0, 1020, 4 do
				for q = i, i + 2 do
					local v = buffer.readu8(palette, q)
					buffer.writeu8(bright, q, math.floor(v + (255 - v) * light + 0.5))
				end
				buffer.writeu8(bright, i + 3, 255)
			end
			pal = bright
		end
		if not plain then
			local keep = fade * 16 / (FADE + 1)
			for y = 0, h - 1 do
				local row, by = math.clamp(y + dy, 0, h - 1) * w, (y % 4) * 4 + 1
				for x = 0, w - 1 do
					local i = row + math.clamp(x + dx, 0, w - 1)
					local ix = buffer.readu8(if BAYER[by + x % 4] < keep then held else now, i)
					buffer.writeu32(out, (y * w + x) * 4, buffer.readu32(pal, ix * 4))
				end
			end
		elseif whole then
			for i = 0, count - 1 do
				buffer.writeu32(out, i * 4, buffer.readu32(palette, buffer.readu8(now, i) * 4))
			end
		end
		whole = not plain
		fade = math.max(0, fade - 1)
		image:WritePixelsBuffer(Vector2.zero, size, out)
	end

	local art = {} :: Art
	local state: State = { due = os.clock(), fps = info.fps, art = art, draw = draw }
	art.live = true
	art.tap = function()
		wantTap = true
	end
	art.destroy = function()
		local at = table.find(queue, state)
		if at then
			table.remove(queue, at)
			image:Destroy()
		end
		if #queue == 0 and ticking then
			ticking:Disconnect()
			ticking = nil
		end
	end
	table.insert(queue, state)
	if ticking == nil then
		ticking = RunService.Heartbeat:Connect(pump)
	end
	return art
end

return Player
