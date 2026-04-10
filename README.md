# Mini Profile App — Backend API

## Cài đặt & Khởi chạy

### Bước 1 — Cài dependencies
```bash
npm install
```

### Bước 2 — Chạy server
```bash
# Production
npm start

# Development (auto-reload với nodemon)
npm run dev
```
Server sẽ chạy tại: **http://localhost:3000**

---

## Kiểm thử từng API (dùng curl hoặc Postman)

### [1] GET / — Trang chủ
```bash
curl http://localhost:3000/
```

### [2] GET /set-theme/:theme — Đặt theme
```bash
# Đặt theme dark (hợp lệ)
curl -c cookies.txt http://localhost:3000/set-theme/dark

# Đặt theme không hợp lệ → 400 Bad Request
curl http://localhost:3000/set-theme/blue
```

### [3] POST /login — Đăng nhập
```bash
# JSON body
curl -X POST http://localhost:3000/login \
  -H "Content-Type: application/json" \
  -d '{"username": "nguyen_van_a"}' \
  -c cookies.txt -b cookies.txt

# Form-urlencoded body
curl -X POST http://localhost:3000/login \
  -d "username=nguyen_van_a" \
  -c cookies.txt -b cookies.txt

# Username trống → 400 Bad Request
curl -X POST http://localhost:3000/login \
  -H "Content-Type: application/json" \
  -d '{"username": ""}' \
  -c cookies.txt -b cookies.txt
```

### [4] GET /profile — Xem profile (cần đăng nhập)
```bash
# Có session → trả về profile + viewCount tăng
curl http://localhost:3000/profile -b cookies.txt

# Không có session → 401 Unauthorized
curl http://localhost:3000/profile
```

### [5] POST /logout — Đăng xuất
```bash
curl -X POST http://localhost:3000/logout \
  -c cookies.txt -b cookies.txt
```

---

## Biến môi trường (tuỳ chọn)
| Biến               | Mặc định                        | Mô tả                   |
|--------------------|---------------------------------|-------------------------|
| `PORT`             | `3000`                          | Cổng server             |
| `SESSION_SECRET`   | `mini_profile_super_secret_key` | Secret key cho session  |
| `NODE_ENV`         | `development`                   | Môi trường chạy         |

Ví dụ:
```bash
SESSION_SECRET=my_very_secure_key NODE_ENV=production node server.js
```
