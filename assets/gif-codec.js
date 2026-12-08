/**
 * 100% 浏览器本地 GIF 解码与编码引擎（零外部依赖，离线可用）
 * - 解码：优先使用浏览器原生硬件加速 ImageDecoder API，自动提供纯 JS GIF87a/89a LZW 解码兜底
 * - 编码：RGB555 中位切分调色板量化 + 查表映射 + 标准 GIF89a LZW 压缩封装
 */
(() => {
  class ByteWriter {
    constructor(initialCap = 65536) {
      this.buf = new Uint8Array(initialCap);
      this.pos = 0;
    }
    ensure(extra) {
      if (this.pos + extra <= this.buf.length) return;
      let nextCap = this.buf.length * 2;
      while (nextCap < this.pos + extra) nextCap *= 2;
      const next = new Uint8Array(nextCap);
      next.set(this.buf.subarray(0, this.pos));
      this.buf = next;
    }
    writeByte(b) {
      this.ensure(1);
      this.buf[this.pos++] = b & 0xff;
    }
    writeUint16LE(v) {
      this.ensure(2);
      this.buf[this.pos++] = v & 0xff;
      this.buf[this.pos++] = (v >>> 8) & 0xff;
    }
    writeBytes(arr) {
      this.ensure(arr.length);
      this.buf.set(arr, this.pos);
      this.pos += arr.length;
    }
    writeAscii(str) {
      this.ensure(str.length);
      for (let i = 0; i < str.length; i++) {
        this.buf[this.pos++] = str.charCodeAt(i) & 0xff;
      }
    }
    toUint8Array() {
      return this.buf.subarray(0, this.pos);
    }
  }

  // ==================== 纯 JS GIF 解码器（兜底方案） ====================
  function lzwDecode(minCodeSize, data, expectedPixels) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let codeMask = (1 << codeSize) - 1;
    let nextCode = eoiCode + 1;

    const prefix = new Int32Array(4096);
    const suffix = new Uint8Array(4096);
    const stack = new Uint8Array(4096);
    for (let i = 0; i < clearCode; i++) {
      prefix[i] = -1;
      suffix[i] = i;
    }

    const out = new Uint8Array(expectedPixels);
    let outPos = 0;
    let bitBuf = 0;
    let bitCount = 0;
    let bytePos = 0;
    let prevCode = -1;
    let firstChar = 0;

    while (outPos < expectedPixels) {
      while (bitCount < codeSize && bytePos < data.length) {
        bitBuf |= data[bytePos++] << bitCount;
        bitCount += 8;
      }
      if (bitCount < codeSize) break;
      const code = bitBuf & codeMask;
      bitBuf >>>= codeSize;
      bitCount -= codeSize;

      if (code === clearCode) {
        codeSize = minCodeSize + 1;
        codeMask = (1 << codeSize) - 1;
        nextCode = eoiCode + 1;
        prevCode = -1;
        continue;
      }
      if (code === eoiCode) break;

      let cur = code;
      let sp = 0;
      if (cur >= nextCode) {
        if (prevCode === -1) break;
        stack[sp++] = firstChar;
        cur = prevCode;
      }
      while (cur >= clearCode && sp < 4096) {
        stack[sp++] = suffix[cur];
        cur = prefix[cur];
      }
      if (cur < 0) break;
      firstChar = suffix[cur];
      stack[sp++] = firstChar;

      while (sp > 0 && outPos < expectedPixels) {
        out[outPos++] = stack[--sp];
      }

      if (prevCode !== -1 && nextCode < 4096) {
        prefix[nextCode] = prevCode;
        suffix[nextCode] = firstChar;
        nextCode++;
        if (nextCode > codeMask && codeSize < 12) {
          codeSize++;
          codeMask = (1 << codeSize) - 1;
        }
      }
      prevCode = code;
    }
    return out;
  }

  function decodeGifPureJs(u8) {
    if (u8.length < 14) throw new Error("无效的 GIF 文件");
    const sig = String.fromCharCode(u8[0], u8[1], u8[2]);
    if (sig !== "GIF") throw new Error("不是标准 GIF 格式");

    const width = u8[6] | (u8[7] << 8);
    const height = u8[8] | (u8[9] << 8);
    const packed = u8[10];
    const hasGct = (packed & 0x80) !== 0;
    const gctSize = hasGct ? (1 << ((packed & 0x07) + 1)) : 0;

    let pos = 13;
    let gct = null;
    if (hasGct) {
      gct = u8.subarray(pos, pos + gctSize * 3);
      pos += gctSize * 3;
    }

    const canvasRgba = new Uint8ClampedArray(width * height * 4);
    const frames = [];

    let disposal = 0;
    let transparentFlag = false;
    let transparentIndex = -1;
    let delayMs = 100;

    function readSubBlocks() {
      const chunks = [];
      let total = 0;
      while (pos < u8.length) {
        const len = u8[pos++];
        if (len === 0) break;
        const slice = u8.subarray(pos, pos + len);
        chunks.push(slice);
        total += slice.length;
        pos += len;
      }
      const merged = new Uint8Array(total);
      let off = 0;
      for (const ch of chunks) {
        merged.set(ch, off);
        off += ch.length;
      }
      return merged;
    }

    while (pos < u8.length) {
      const introducer = u8[pos++];
      if (introducer === 0x3b) break; // Trailer

      if (introducer === 0x21) {
        // Extension
        const label = u8[pos++];
        if (label === 0xf9) {
          // Graphic Control Extension
          const blockSize = u8[pos++];
          if (blockSize >= 4) {
            const gcePacked = u8[pos];
            disposal = (gcePacked >>> 2) & 0x07;
            transparentFlag = (gcePacked & 0x01) !== 0;
            const delayCs = u8[pos + 1] | (u8[pos + 2] << 8);
            delayMs = delayCs > 0 ? delayCs * 10 : 100;
            transparentIndex = u8[pos + 3];
          }
          pos += blockSize;
          if (u8[pos] === 0) pos++;
        } else {
          readSubBlocks();
        }
        continue;
      }

      if (introducer === 0x2c) {
        // Image Descriptor
        const left = u8[pos] | (u8[pos + 1] << 8);
        const top = u8[pos + 2] | (u8[pos + 3] << 8);
        const fw = u8[pos + 4] | (u8[pos + 5] << 8);
        const fh = u8[pos + 6] | (u8[pos + 7] << 8);
        const imgPacked = u8[pos + 8];
        pos += 9;

        const hasLct = (imgPacked & 0x80) !== 0;
        const interlaced = (imgPacked & 0x40) !== 0;
        const lctSize = hasLct ? (1 << ((imgPacked & 0x07) + 1)) : 0;

        let ct = gct;
        if (hasLct) {
          ct = u8.subarray(pos, pos + lctSize * 3);
          pos += lctSize * 3;
        }

        const minCodeSize = u8[pos++];
        const lzwData = readSubBlocks();
        const indices = lzwDecode(minCodeSize, lzwData, fw * fh);

        const prevSnapshot = disposal === 3 ? new Uint8ClampedArray(canvasRgba) : null;

        const rowOrder = [];
        if (interlaced) {
          const starts = [0, 4, 2, 1];
          const steps = [8, 8, 4, 2];
          for (let pass = 0; pass < 4; pass++) {
            for (let y = starts[pass]; y < fh; y += steps[pass]) rowOrder.push(y);
          }
        } else {
          for (let y = 0; y < fh; y++) rowOrder.push(y);
        }

        if (ct) {
          for (let rowIdx = 0; rowIdx < rowOrder.length; rowIdx++) {
            const fy = rowOrder[rowIdx];
            const gy = top + fy;
            if (gy < 0 || gy >= height) continue;
            const srcRow = rowIdx * fw;
            const dstRow = gy * width;
            for (let fx = 0; fx < fw; fx++) {
              const gx = left + fx;
              if (gx < 0 || gx >= width) continue;
              const ci = indices[srcRow + fx];
              if (transparentFlag && ci === transparentIndex) continue;
              const cOff = ci * 3;
              const dOff = (dstRow + gx) * 4;
              canvasRgba[dOff] = ct[cOff];
              canvasRgba[dOff + 1] = ct[cOff + 1];
              canvasRgba[dOff + 2] = ct[cOff + 2];
              canvasRgba[dOff + 3] = 255;
            }
          }
        }

        frames.push({
          rgba: new Uint8ClampedArray(canvasRgba),
          width,
          height,
          delayMs: Math.max(20, delayMs)
        });

        if (disposal === 2) {
          for (let fy = 0; fy < fh; fy++) {
            const gy = top + fy;
            if (gy < 0 || gy >= height) continue;
            for (let fx = 0; fx < fw; fx++) {
              const gx = left + fx;
              if (gx < 0 || gx >= width) continue;
              const dOff = (gy * width + gx) * 4;
              canvasRgba[dOff] = 0;
              canvasRgba[dOff + 1] = 0;
              canvasRgba[dOff + 2] = 0;
              canvasRgba[dOff + 3] = 0;
            }
          }
        } else if (disposal === 3 && prevSnapshot) {
          canvasRgba.set(prevSnapshot);
        }

        disposal = 0;
        transparentFlag = false;
        transparentIndex = -1;
        delayMs = 100;
      }
    }

    if (frames.length === 0) throw new Error("未能解析出 GIF 帧数据");
    return { width, height, frames };
  }

  // 优先使用硬件加速 ImageDecoder，失败自动回退纯 JS 解码
  async function decodeGif(arrayBuffer) {
    if (typeof ImageDecoder !== "undefined") {
      try {
        const supported = await ImageDecoder.isTypeSupported("image/gif");
        if (supported) {
          const decoder = new ImageDecoder({ data: arrayBuffer.slice(0), type: "image/gif" });
          await decoder.tracks.ready;
          const track = decoder.tracks.selectedTrack;
          const frameCount = track ? track.frameCount : 0;
          if (frameCount > 0) {
            const frames = [];
            let w = 0;
            let h = 0;
            let workCanvas = null;
            let workCtx = null;

            for (let i = 0; i < frameCount; i++) {
              const res = await decoder.decode({ frameIndex: i });
              const img = res.image;
              if (!workCanvas) {
                w = img.displayWidth || img.codedWidth;
                h = img.displayHeight || img.codedHeight;
                workCanvas = document.createElement("canvas");
                workCanvas.width = w;
                workCanvas.height = h;
                workCtx = workCanvas.getContext("2d", { willReadFrequently: true });
              }
              workCtx.clearRect(0, 0, w, h);
              workCtx.drawImage(img, 0, 0, w, h);
              const imgData = workCtx.getImageData(0, 0, w, h);
              const durationUs = img.duration;
              const delayMs = durationUs && durationUs > 0 ? Math.max(20, Math.round(durationUs / 1000)) : 100;
              img.close();
              frames.push({
                rgba: new Uint8ClampedArray(imgData.data),
                width: w,
                height: h,
                delayMs
              });
            }
            decoder.close();
            if (frames.length > 0) {
              return { width: w, height: h, frames };
            }
          }
          decoder.close();
        }
      } catch {
        // 回退至纯 JS 解码器
      }
    }
    return decodeGifPureJs(new Uint8Array(arrayBuffer));
  }

  // ==================== 调色板量化与标准 GIF89a 编码器 ====================
  function quantizeFrame(rgba, maxColors) {
    const hist = new Uint32Array(32768);
    let hasTransparent = false;
    const totalPixels = rgba.length >>> 2;

    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] < 128) {
        hasTransparent = true;
        continue;
      }
      const key = ((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3);
      hist[key]++;
    }

    const entries = [];
    for (let key = 0; key < 32768; key++) {
      const count = hist[key];
      if (count > 0) {
        entries.push({
          key,
          r: (key >> 10) & 31,
          g: (key >> 5) & 31,
          b: key & 31,
          count
        });
      }
    }

    const colorSlots = hasTransparent ? Math.max(2, maxColors - 1) : Math.max(2, maxColors);
    let boxes = [];

    function makeBox(list) {
      let rMin = 31, rMax = 0, gMin = 31, gMax = 0, bMin = 31, bMax = 0, count = 0;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.r < rMin) rMin = e.r;
        if (e.r > rMax) rMax = e.r;
        if (e.g < gMin) gMin = e.g;
        if (e.g > gMax) gMax = e.g;
        if (e.b < bMin) bMin = e.b;
        if (e.b > bMax) bMax = e.b;
        count += e.count;
      }
      const range = Math.max(rMax - rMin, gMax - gMin, bMax - bMin);
      return { list, rMin, rMax, gMin, gMax, bMin, bMax, range, count };
    }

    if (entries.length > 0) {
      boxes.push(makeBox(entries));
      while (boxes.length < colorSlots) {
        let bestIdx = -1;
        let bestScore = -1;
        for (let i = 0; i < boxes.length; i++) {
          const b = boxes[i];
          if (b.list.length > 1 && b.range > 0) {
            const score = b.range * b.count;
            if (score > bestScore) {
              bestScore = score;
              bestIdx = i;
            }
          }
        }
        if (bestIdx === -1) break;
        const box = boxes.splice(bestIdx, 1)[0];
        const rSpan = box.rMax - box.rMin;
        const gSpan = box.gMax - box.gMin;
        const bSpan = box.bMax - box.bMin;
        if (gSpan >= rSpan && gSpan >= bSpan) {
          box.list.sort((a, b) => a.g - b.g);
        } else if (rSpan >= bSpan) {
          box.list.sort((a, b) => a.r - b.r);
        } else {
          box.list.sort((a, b) => a.b - b.b);
        }
        let acc = 0;
        const half = box.count / 2;
        let split = 1;
        for (let i = 0; i < box.list.length - 1; i++) {
          acc += box.list[i].count;
          if (acc >= half) {
            split = i + 1;
            break;
          }
        }
        boxes.push(makeBox(box.list.slice(0, split)));
        boxes.push(makeBox(box.list.slice(split)));
      }
    }

    // 调色板长度必须为 2 的幂（4..256）
    let paletteSize = 4;
    while (paletteSize < maxColors && paletteSize < 256) paletteSize <<= 1;
    const palette = new Uint8Array(paletteSize * 3);
    const paletteColors = [];

    for (let i = 0; i < boxes.length; i++) {
      const list = boxes[i].list;
      let rSum = 0, gSum = 0, bSum = 0, cSum = 0;
      for (let j = 0; j < list.length; j++) {
        const e = list[j];
        rSum += ((e.r << 3) | (e.r >> 2)) * e.count;
        gSum += ((e.g << 3) | (e.g >> 2)) * e.count;
        bSum += ((e.b << 3) | (e.b >> 2)) * e.count;
        cSum += e.count;
      }
      const r = cSum ? Math.round(rSum / cSum) : 0;
      const g = cSum ? Math.round(gSum / cSum) : 0;
      const b = cSum ? Math.round(bSum / cSum) : 0;
      palette[i * 3] = r;
      palette[i * 3 + 1] = g;
      palette[i * 3 + 2] = b;
      paletteColors.push([r, g, b]);
    }

    const transparentIndex = hasTransparent ? Math.min(paletteSize - 1, paletteColors.length) : -1;
    const colorCount = paletteColors.length;

    // 查表映射像素到调色板索引
    const lut = new Int16Array(32768);
    lut.fill(-1);
    const indices = new Uint8Array(totalPixels);

    for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
      if (hasTransparent && rgba[i + 3] < 128) {
        indices[p] = transparentIndex;
        continue;
      }
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let idx = lut[key];
      if (idx === -1) {
        let best = 0;
        let bestDist = Infinity;
        for (let c = 0; c < colorCount; c++) {
          const pc = paletteColors[c];
          const dr = r - pc[0], dg = g - pc[1], db = b - pc[2];
          const dist = dr * dr * 2 + dg * dg * 4 + db * db;
          if (dist < bestDist) {
            bestDist = dist;
            best = c;
            if (dist === 0) break;
          }
        }
        lut[key] = best;
        idx = best;
      }
      indices[p] = idx;
    }

    return { palette, paletteSize, indices, transparentIndex };
  }

  function lzwEncodeToWriter(writer, indices, minCodeSize) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let nextCode = eoiCode + 1;

    // 开放寻址哈希表（大小 8192，负载因子 <= 0.5，极速编码）
    const TABLE_SIZE = 8192;
    const TABLE_MASK = TABLE_SIZE - 1;
    const keys = new Int32Array(TABLE_SIZE);
    const vals = new Int16Array(TABLE_SIZE);
    keys.fill(-1);

    writer.writeByte(minCodeSize);

    const subBlock = new Uint8Array(255);
    let subPos = 0;
    let bitBuf = 0;
    let bitCount = 0;

    function flushSubBlock() {
      if (subPos > 0) {
        writer.writeByte(subPos);
        writer.writeBytes(subBlock.subarray(0, subPos));
        subPos = 0;
      }
    }

    function emit(code) {
      bitBuf |= code << bitCount;
      bitCount += codeSize;
      while (bitCount >= 8) {
        subBlock[subPos++] = bitBuf & 0xff;
        bitBuf >>>= 8;
        bitCount -= 8;
        if (subPos === 255) flushSubBlock();
      }
    }

    emit(clearCode);

    if (indices.length > 0) {
      let prefix = indices[0];
      for (let i = 1; i < indices.length; i++) {
        const k = indices[i];
        const combined = (prefix << 8) | k;
        let slot = ((combined * 2654435761) >>> 19) & TABLE_MASK;
        let found = -1;
        while (keys[slot] !== -1) {
          if (keys[slot] === combined) {
            found = vals[slot];
            break;
          }
          slot = (slot + 1) & TABLE_MASK;
        }

        if (found !== -1) {
          prefix = found;
        } else {
          emit(prefix);
          if (nextCode < 4096) {
            keys[slot] = combined;
            vals[slot] = nextCode++;
            if (nextCode > (1 << codeSize) && codeSize < 12) {
              codeSize++;
            }
          } else {
            emit(clearCode);
            keys.fill(-1);
            codeSize = minCodeSize + 1;
            nextCode = eoiCode + 1;
          }
          prefix = k;
        }
      }
      emit(prefix);
    }

    emit(eoiCode);
    if (bitCount > 0) {
      subBlock[subPos++] = bitBuf & 0xff;
    }
    flushSubBlock();
    writer.writeByte(0x00); // Block Terminator
  }

  function encodeGif(frames, width, height, options = {}) {
    const maxColors = Math.max(8, Math.min(256, options.maxColors || 128));
    const writer = new ByteWriter(Math.max(32768, width * height * Math.min(frames.length, 4)));

    // Header
    writer.writeAscii("GIF89a");
    // Logical Screen Descriptor (no GCT, each frame carries optimized LCT)
    writer.writeUint16LE(width);
    writer.writeUint16LE(height);
    writer.writeByte(0x70); // Color Resolution = 8-bit, no GCT
    writer.writeByte(0x00); // Background color index
    writer.writeByte(0x00); // Pixel aspect ratio

    // NETSCAPE2.0 Application Extension (infinite loop)
    writer.writeBytes([
      0x21, 0xff, 0x0b,
      0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
      0x03, 0x01, 0x00, 0x00, 0x00
    ]);

    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      const { palette, paletteSize, indices, transparentIndex } = quantizeFrame(f.rgba, maxColors);
      const lctBits = Math.round(Math.log2(paletteSize)) - 1;
      const minCodeSize = Math.max(2, Math.round(Math.log2(paletteSize)));
      const delayCs = Math.max(2, Math.round((f.delayMs || 100) / 10));
      const hasTrans = transparentIndex >= 0;

      // Graphic Control Extension
      writer.writeByte(0x21);
      writer.writeByte(0xf9);
      writer.writeByte(0x04);
      // disposal = 2 (restore to background) when transparent, else 1 (do not dispose)
      writer.writeByte((hasTrans ? 0x08 : 0x04) | (hasTrans ? 0x01 : 0x00));
      writer.writeUint16LE(delayCs);
      writer.writeByte(hasTrans ? transparentIndex : 0x00);
      writer.writeByte(0x00);

      // Image Descriptor
      writer.writeByte(0x2c);
      writer.writeUint16LE(0);
      writer.writeUint16LE(0);
      writer.writeUint16LE(width);
      writer.writeUint16LE(height);
      writer.writeByte(0x80 | (lctBits & 0x07)); // LCT flag + LCT size

      // Local Color Table
      writer.writeBytes(palette);

      // LZW Image Data
      lzwEncodeToWriter(writer, indices, minCodeSize);
    }

    // Trailer
    writer.writeByte(0x3b);
    return new Blob([writer.toUint8Array()], { type: "image/gif" });
  }

  window.LocalGifCodec = { decodeGif, encodeGif };
})();
