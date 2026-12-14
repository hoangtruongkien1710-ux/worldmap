import { describe, expect, it } from "vitest";
import { matchPerson, type Person } from "./dedupe";

const an: Person = { ref: "HS0001", name: "Nguyễn Minh An", phones: ["0987000001"], birth: "2012-01-01" };
const noPhone: Person = { ref: "HS0002", name: "Lê Thị Hoa", phones: [], birth: "2011-05-05" };

describe("trùng hồ sơ khi nhập data", () => {
  it("cùng tên + cùng SĐT → trùng (không phân biệt dấu, hoa thường)", () => {
    expect(matchPerson({ name: "nguyen minh an", phones: ["0987000001"], birth: null }, [an]).dup?.ref).toBe("HS0001");
  });
  it("anh em chung SĐT phụ huynh, khác tên → không trùng, ghi chú chung SĐT", () => {
    const r = matchPerson({ name: "Nguyễn Minh Bảo", phones: ["0987000001"], birth: null }, [an]);
    expect(r.dup).toBeNull();
    expect(r.shared?.ref).toBe("HS0001");
  });
  it("không có SĐT: cùng tên + cùng ngày sinh → trùng (nhập lại file không nhân đôi)", () => {
    expect(matchPerson({ name: "Lê Thị Hoa", phones: [], birth: "2011-05-05" }, [noPhone]).dup?.ref).toBe("HS0002");
    expect(matchPerson({ name: "Lê Thị Hoa", phones: [], birth: "2012-05-05" }, [noPhone]).dup).toBeNull();
  });
});
