-- lune run player.test.luau <картина.rbxmx> <отпечатки> [кадров] [медленно]: настоящий Luau рисует ровно те кадры, что записаны.
-- «медленно» — без ускорения (--!native), как на айфоне и компьютере.
-- Roblox здесь подменён: проверяется наш код, а не их EditableImage.
local fs, luau, process, roblox, serde =
	require("@lune/fs"), require("@lune/luau"), require("@lune/process"), require("@lune/roblox"), require("@lune/serde")
local model = roblox.deserializeModel(fs.readFile(process.args[1]))[1]
local raw = string.split(fs.readFile(process.args[2]), "\n")

local shown: buffer? = nil
local writes, clock, decoded = 0, 0, false
local beat: (() -> ())? = nil
local cache = {}
local function load(module)
	cache[module.Name] = cache[module.Name] or luau.load(module.Source)()
	return cache[module.Name]
end
local services = {
	AssetService = {
		CreateEditableImage = function()
			return {
				WritePixelsBuffer = function(_, _, _, b)
					shown = b
					writes += 1
				end,
				Destroy = function() end,
			}
		end,
	},
	EncodingService = {
		DecompressBuffer = function(_, b)
			decoded = true
			return buffer.fromstring(serde.decompress("zstd" :: any, buffer.tostring(b)))
		end,
	},
	RunService = {
		Heartbeat = {
			Connect = function(_, f)
				beat = f
				return { Disconnect = function() beat = nil end }
			end,
		},
	},
}
-- base64 в Lune отдельно нет
local ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
local rev = {}
for i = 1, 64 do
	rev[string.byte(ABC, i)] = i - 1
end
services.EncodingService.Base64Decode = function(_, b)
	local n = buffer.len(b)
	local pad = 0
	while pad < 2 and buffer.readu8(b, n - 1 - pad) == 61 do
		pad += 1
	end
	local size = n // 4 * 3 - pad
	local out = buffer.create(size)
	for i = 0, n - 4, 4 do
		local v = 0
		for k = 0, 3 do
			v = v * 64 + (rev[buffer.readu8(b, i + k)] or 0)
		end
		for k = 0, 2 do
			local at = i // 4 * 3 + k
			if at < size then
				buffer.writeu8(out, at, bit32.extract(v, 16 - k * 8, 8))
			end
		end
	end
	return out
end

local pickAt = 0
local env = {
	game = { GetService = function(_, name) return (services :: any)[name] end },
	Vector2 = { new = function(x, y) return { X = x, Y = y } end, zero = {} },
	Content = { fromObject = function(o) return o end },
	Enum = { ResamplerMode = { Pixelated = 1 }, CompressionAlgorithm = { Zstd = 1 } },
	Random = { new = function() return { NextInteger = function(_, a, b) pickAt += 1; return a + pickAt % (b - a + 1) end } end },
	os = { clock = function() return clock end },
	require = load,
}
-- подмены приходят местными переменными: чужое окружение (environment) отключает ускорение, и время кадра врёт в разы
local names, values = {}, {}
for k, v in env do
	table.insert(names, k)
	table.insert(values, v)
end
local head = (if process.args[4] then "" else "--!native\n") .. "local " .. table.concat(names, ", ") .. " = ...\n"
local Player = luau.load(head .. model:FindFirstChild("Player").Source, { codegenEnabled = process.args[4] == nil })(table.unpack(values))
local info = load(model:FindFirstChild("Info"))
local art = Player.mount({}, model)

-- по хвостам кусков узнаём, какой кусок играет: каждый показанный кадр ищем среди записанных
local first, last, total = {}, {}, 0
for i, t in info.takes do
	first[i] = total
	for _, c in t.chunks do
		total += c.n
	end
	last[total - 1] = true
end
assert(#raw == total, "в записи не столько кадров")
local index = {}
for i = 0, total - 1 do
	local h = raw[i + 1]
	index[h] = index[h] or {}
	index[h][i] = true
end
local found, faded, breaks, seams, taps = 0, 0, 0, 0, 0
local seamAt = -9
local was: { [number]: boolean }? = nil -- один и тот же кадр бывает в разных кусках: держим все возможные места
local plain, heavy = {}, {}
local tapFrom = total
for i, t in info.takes do
	if t.tap then
		tapFrom = math.min(tapFrom, first[i])
	end
end
local wanted = tonumber(process.args[3]) or 400
for i = 1, wanted do
	clock += 1 / info.fps
	if i == wanted // 2 then
		art.tap()
	end
	local before = writes
	local t0 = os.clock()
	assert(beat)()
	local ms = (os.clock() - t0) * 1000
	assert(writes == before + 1, "за один такт должна обновиться ровно одна картинка")
	local at = index[serde.hash("sha256", buffer.tostring(shown :: buffer))]
	if at then
		found += 1
		local now: { [number]: boolean } = {}
		if was then
			for k in was do
				if at[k + 1] then
					now[k + 1] = true
				end
			end
			if next(now) == nil then
				-- восемь кадров после конца куска идёт рассыпание; если герой там стоит, оно похоже на записанный кадр
				if i - seamAt <= 8 then
					seams += 1
				else
					breaks += 1
				end
				now = at
			end
		else
			now = at
		end
		was = now
		for k in now do
			seamAt = if last[k] then i else seamAt
		end
		local tapped = i > wanted // 2
		for k in now do
			tapped = tapped and k >= tapFrom
		end
		if tapped then
			taps += 1
		end
	else
		faded += 1
		was = nil
	end
	table.insert(if decoded then heavy else plain, ms)
	decoded = false
end
table.sort(plain)
table.sort(heavy)
print(string.format("кадров %d: точно как записано %d, рассыпание на стыке %d, лишних скачков %d, кадров касания %d; Luau: кадр %.1f мс, худший %.1f",
	wanted, found, faded, breaks, taps, plain[#plain // 2 + 1], plain[#plain]))
assert(taps > 0 or tapFrom == total, "касание не сыграло")
assert(breaks == 0, "кадры идут не подряд")
assert((faded % 8 == 0 and faded > 0) or seams > 0 or wanted <= total, "рассыпание не на стыках")
assert(faded < wanted // 3, "рассыпание слишком долгое")
art.live = false
local before = writes
clock += 1;
(beat :: any)()
assert(writes == before, "замершая картина не должна рисоваться")
art.destroy()
assert(beat == nil, "после destroy такт отключён")
