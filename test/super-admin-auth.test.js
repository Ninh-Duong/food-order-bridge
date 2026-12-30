const test = require('node:test');
const assert = require('node:assert/strict');

process.env.SUPER_ADMIN_PHONE = '0900000000';
process.env.SUPER_ADMIN_PASSWORD = 'test-only-password';
delete process.env.SUPER_ADMIN_PASSWORD_HASH;

const {
  loginSuperAdmin,
  issueSuperAdminToken,
  parseSuperAdminToken
} = require('../src/services/super-admin-service');

test('Super Admin Auth Realm Unit Tests', async (t) => {
  await t.test('loginSuperAdmin: Đăng nhập thành công với thông tin Super Admin đúng', async () => {
    const result = await loginSuperAdmin('0900000000', 'test-only-password');
    assert.ok(result);
    assert.equal(result.superAdmin.role, 'SUPER_ADMIN');
    assert.ok(result.token);
  });

  await t.test('loginSuperAdmin: Từ chối đăng nhập khi sai mật khẩu', async () => {
    const result = await loginSuperAdmin('0900000000', 'WrongPassword');
    assert.equal(result, null);
  });

  await t.test('loginSuperAdmin: Bị tắt khi thiếu cấu hình, không có tài khoản mặc định', async (t2) => {
    const saved = { phone: process.env.SUPER_ADMIN_PHONE, password: process.env.SUPER_ADMIN_PASSWORD };
    t2.after(() => {
      process.env.SUPER_ADMIN_PHONE = saved.phone;
      process.env.SUPER_ADMIN_PASSWORD = saved.password;
    });
    delete process.env.SUPER_ADMIN_PASSWORD;
    assert.equal(await loginSuperAdmin('0900000000', 'SuperAdmin123!'), null);
    process.env.SUPER_ADMIN_PASSWORD = saved.password;
    delete process.env.SUPER_ADMIN_PHONE;
    assert.equal(await loginSuperAdmin('0900000000', saved.password), null);
  });

  await t.test('Token ký bằng khóa mặc định cũ (đã công khai) bị từ chối', () => {
    const crypto = require('node:crypto');
    const { parseToken } = require('../src/services/auth-service');
    const forge = (claims, secret) => {
      const payload = Buffer.from(JSON.stringify({ ...claims, exp: Math.floor(Date.now() / 1000) + 60 })).toString('base64url');
      return `${payload}.${crypto.createHmac('sha256', secret).update(payload).digest('base64url')}`;
    };
    assert.equal(parseSuperAdminToken(forge({ role: 'SUPER_ADMIN' }, 'local-super-admin-secret-change-me-32chars')), null);
    assert.equal(parseToken(forge({ role: 'admin' }, 'local-development-auth-secret-change-me-32chars')), null);
  });

  await t.test('parseSuperAdminToken: Giải mã token Super Admin hợp lệ', () => {
    const token = issueSuperAdminToken('+84900000000');
    const parsed = parseSuperAdminToken(token);
    assert.ok(parsed);
    assert.equal(parsed.role, 'SUPER_ADMIN');
    assert.equal(parsed.phone, '+84900000000');
  });

  await t.test('parseSuperAdminToken: Từ chối token bị sửa đổi chữ ký (tampered token)', () => {
    const token = issueSuperAdminToken('+84900000000');
    const tampered = token.slice(0, -5) + 'fake1';
    const parsed = parseSuperAdminToken(tampered);
    assert.equal(parsed, null);
  });
});
