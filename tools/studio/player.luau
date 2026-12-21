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

export type Art = { live: boolean, tap: () -> (), destroy: () -> () }
type Chunk = { n: number, d: { string } }
type Take = { tap: boolean, name: string, chunks: { Chunk } }
type State = { due: number, fps: number, art: Art, draw: () -> () }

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

	local palette = EncodingService:Base64Decode(buffer.fromstring(info.palette))
	local bright = buffer.create(1024) -- та же палитра, засвеченная вспышкой
	local out = buffer.create(count * 4)
	local now, held = buffer.create(count), buffer.create(count) -- что на экране; чем кончился прошлый кусок
	local rng = Random.new()
	local take, last, c, f, beat = 1, 0, 1, 0, 0
	local wantTap, fade = false, 0
	local whole = true -- следующий кадр рисовать целиком
	local pixels: buffer? = nil
	local loops: { [number]: buffer } = {}
	local blank = buffer.create(count)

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
	local function load(names: { string }): buffer
		local text = table.create(#names)
		for i, name in names do
			text[i] = (require :: any)(data:FindFirstChild(name))
		end
		local packed = EncodingService:Base64Decode(buffer.fromstring(table.concat(text)))
		return EncodingService:DecompressBuffer(packed, Enum.CompressionAlgorithm.Zstd)
	end
	local function draw()
		local chunks = takes[take].chunks
		if pixels ~= nil and f >= chunks[c].n then
			pixels, f, c = nil, 0, c + 1
			if c > #chunks then
				buffer.copy(held, 0, now)
				last = take
				take, c, fade = choose(), 1, FADE
				beat = 0
				loops = { loops[1] } -- редкие фоны памяти не держат
			end
		end
		local chunk = takes[take].chunks[c]
		local src = pixels or load(chunk.d)
		pixels = src
		beat += 1
		local head = f * 4
		local k, dx, dy, flash =
			buffer.readu8(src, head) + 1,
			buffer.readu8(src, head + 1) - 128,
			buffer.readu8(src, head + 2) - 128,
			buffer.readu8(src, head + 3)
		local o = chunk.n * 4 + f * count
		-- фон ходит по своему кругу; в записи ноль значит «здесь виден фон»
		local back, bo = blank, 0
		if info.loops[k] then
			back = loops[k] or load(info.loops[k])
			loops[k] = back
			bo = beat % info.loopFrames * count
		end
		local shaken = dx ~= 0 or dy ~= 0
		local plain = fade == 0 and flash == 0 and not shaken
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
		for i = 0, count - 4, 4 do
			local four = buffer.readu32(src, o + i)
			if four == 0 then
				four = buffer.readu32(back, bo + i)
			elseif
				bit32.band(four, 255) == 0
				or bit32.band(four, 0xFF00) == 0
				or bit32.band(four, 0xFF0000) == 0
				or four < 0x1000000
			then
				local under = buffer.readu32(back, bo + i)
				for shift = 0, 24, 8 do
					if bit32.extract(four, shift, 8) == 0 then
						four = bit32.bor(four, bit32.lshift(bit32.extract(under, shift, 8), shift))
					end
				end
			end
			-- меняется малая часть точек: трогаем только новые
			if whole or four ~= buffer.readu32(now, i) then
				buffer.writeu32(now, i, four)
				if plain then
					local at = i * 4
					buffer.writeu32(out, at, buffer.readu32(pal, bit32.band(four, 255) * 4))
					buffer.writeu32(out, at + 4, buffer.readu32(pal, bit32.extract(four, 8, 8) * 4))
					buffer.writeu32(out, at + 8, buffer.readu32(pal, bit32.extract(four, 16, 8) * 4))
					buffer.writeu32(out, at + 12, buffer.readu32(pal, bit32.rshift(four, 24) * 4))
				end
			end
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
		end
		whole = not plain
		fade = math.max(0, fade - 1)
		f += 1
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
	take = choose()
	table.insert(queue, state)
	if ticking == nil then
		ticking = RunService.Heartbeat:Connect(pump)
	end
	return art
end

return Player
