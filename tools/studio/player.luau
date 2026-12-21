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
	local out, held = buffer.create(count * 4), buffer.create(count)
	local rng = Random.new()
	local take, last, c, f = 1, 0, 1, 0
	local wantTap, fade = false, 0
	local whole = true -- следующий кадр рисовать целиком
	local pixels: buffer? = nil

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
	local function load(chunk: Chunk): buffer
		local text = table.create(#chunk.d)
		for i, name in chunk.d do
			text[i] = (require :: any)(data:FindFirstChild(name))
		end
		local packed = EncodingService:Base64Decode(buffer.fromstring(table.concat(text)))
		return EncodingService:DecompressBuffer(packed, Enum.CompressionAlgorithm.Zstd)
	end
	local function draw()
		local chunks = takes[take].chunks
		if pixels ~= nil and f >= chunks[c].n then
			buffer.copy(held, 0, pixels, (f - 1) * count, count)
			pixels, f, c = nil, 0, c + 1
			if c > #chunks then
				last = take
				take, c, fade = choose(), 1, FADE
			end
		end
		local src = pixels or load(takes[take].chunks[c])
		pixels = src
		local o = f * count
		if fade > 0 then
			local keep = fade * 16 / (FADE + 1)
			for y = 0, h - 1 do
				local row, by = y * w, (y % 4) * 4 + 1
				for x = 0, w - 1 do
					local i = row + x
					local ix = if BAYER[by + x % 4] < keep then buffer.readu8(held, i) else buffer.readu8(src, o + i)
					buffer.writeu32(out, i * 4, buffer.readu32(palette, ix * 4))
				end
			end
			fade -= 1
			whole = true
		else
			-- обычно меняется малая часть точек: сравниваем с прошлым кадром по четыре и трогаем только новые
			local prev, po = src, o - count
			if f == 0 then
				prev, po = held, 0
			end
			for i = 0, count - 4, 4 do
				local four = buffer.readu32(src, o + i)
				if whole or four ~= buffer.readu32(prev, po + i) then
					local at = i * 4
					buffer.writeu32(out, at, buffer.readu32(palette, bit32.band(four, 255) * 4))
					buffer.writeu32(out, at + 4, buffer.readu32(palette, bit32.extract(four, 8, 8) * 4))
					buffer.writeu32(out, at + 8, buffer.readu32(palette, bit32.extract(four, 16, 8) * 4))
					buffer.writeu32(out, at + 12, buffer.readu32(palette, bit32.rshift(four, 24) * 4))
				end
			end
			whole = false
		end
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
