function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Fast scanline flood fill on CanvasRenderingContext2D with color tolerance
 * so anti-aliased stroke edges fill cleanly without white halos.
 */
export function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 36,
): void {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);

  if (sx < 0 || sx >= width || sy < 0 || sy >= height) return;

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const [fr, fg, fb] = hexToRgb(fillHex);

  // Skip if target pixel is already effectively the fill color
  if (
    Math.abs(sr - fr) <= 4 &&
    Math.abs(sg - fg) <= 4 &&
    Math.abs(sb - fb) <= 4 &&
    sa >= 250
  ) {
    return;
  }

  const visited = new Uint8Array(width * height);

  const matchesStart = (pixelIndex: number): boolean => {
    const i = pixelIndex * 4;
    return (
      Math.abs(data[i] - sr) <= tolerance &&
      Math.abs(data[i + 1] - sg) <= tolerance &&
      Math.abs(data[i + 2] - sb) <= tolerance &&
      Math.abs(data[i + 3] - sa) <= tolerance
    );
  };

  const setPixel = (pixelIndex: number) => {
    const i = pixelIndex * 4;
    data[i] = fr;
    data[i + 1] = fg;
    data[i + 2] = fb;
    data[i + 3] = 255;
  };

  const stack: number[] = [sx, sy];

  while (stack.length > 0) {
    const y = stack.pop()!;
    let x = stack.pop()!;

    let rowOffset = y * width;
    if (visited[rowOffset + x] || !matchesStart(rowOffset + x)) {
      continue;
    }

    // Move left to edge of span
    while (x > 0 && !visited[rowOffset + x - 1] && matchesStart(rowOffset + x - 1)) {
      x--;
    }

    let spanAbove = false;
    let spanBelow = false;

    while (x < width && !visited[rowOffset + x] && matchesStart(rowOffset + x)) {
      const idx = rowOffset + x;
      visited[idx] = 1;
      setPixel(idx);

      if (y > 0) {
        const upIdx = idx - width;
        const upMatches = !visited[upIdx] && matchesStart(upIdx);
        if (!spanAbove && upMatches) {
          stack.push(x, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatches) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const downIdx = idx + width;
        const downMatches = !visited[downIdx] && matchesStart(downIdx);
        if (!spanBelow && downMatches) {
          stack.push(x, y + 1);
          spanBelow = true;
        } else if (spanBelow && !downMatches) {
          spanBelow = false;
        }
      }

      x++;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}
