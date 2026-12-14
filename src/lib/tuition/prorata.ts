/** Học phí theo buổi còn lại khi vào lớp giữa khóa: học phí × buổi còn lại / tổng buổi, làm tròn tới 1.000đ. */
export function proRataFee(fee: number, remaining: number, total: number): number {
  if (!(total > 0) || remaining >= total) return fee;
  return Math.round((fee * Math.max(0, remaining)) / total / 1000) * 1000;
}
