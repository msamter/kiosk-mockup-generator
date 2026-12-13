export type Point2D = readonly [number, number];
export type QuadCorners = readonly [Point2D, Point2D, Point2D, Point2D];

/**
 * Solves an exact 2D planar perspective homography mapping
 * (0,0)->TL, (w,0)->TR, (w,h)->BR, (0,h)->BL into a CSS column-major matrix3d string.
 */
export function computePerspectiveMatrix3d(
  srcWidth: number,
  srcHeight: number,
  corners: QuadCorners
): string {
  const src: readonly Point2D[] = [
    [0, 0],
    [srcWidth, 0],
    [srcWidth, srcHeight],
    [0, srcHeight],
  ];

  const matrix: number[][] = [];
  const rhs: number[] = [];

  for (let i = 0; i < 4; i += 1) {
    const [sx, sy] = src[i];
    const [dx, dy] = corners[i];
    matrix.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    rhs.push(dx);
    matrix.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    rhs.push(dy);
  }

  // Gaussian elimination with partial pivoting
  const n = 8;
  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    let maxAbs = Math.abs(matrix[col][col]);
    for (let row = col + 1; row < n; row += 1) {
      const absVal = Math.abs(matrix[row][col]);
      if (absVal > maxAbs) {
        maxAbs = absVal;
        pivotRow = row;
      }
    }
    if (pivotRow !== col) {
      [matrix[col], matrix[pivotRow]] = [matrix[pivotRow], matrix[col]];
      [rhs[col], rhs[pivotRow]] = [rhs[pivotRow], rhs[col]];
    }

    const pivot = matrix[col][col];
    if (Math.abs(pivot) < 1e-12) {
      return 'none';
    }

    for (let c = col; c < n; c += 1) {
      matrix[col][c] /= pivot;
    }
    rhs[col] /= pivot;

    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = matrix[row][col];
      if (factor === 0) continue;
      for (let c = col; c < n; c += 1) {
        matrix[row][c] -= factor * matrix[col][c];
      }
      rhs[row] -= factor * rhs[col];
    }
  }

  const [h0, h1, h2, h3, h4, h5, h6, h7] = rhs;
  const f = (v: number) => (Math.abs(v) < 1e-10 ? '0' : v.toFixed(8));
  return `matrix3d(${f(h0)},${f(h3)},0,${f(h6)},${f(h1)},${f(h4)},0,${f(h7)},0,0,1,0,${f(h2)},${f(h5)},0,1)`;
}
