# 🎈 Kids English

> Nền tảng học tiếng Anh vui nhộn dành cho trẻ từ **3–8 tuổi**.

Kids English kết hợp lộ trình học trực quan, flashcard, luyện nói AI, quiz và mini game trong một hệ thống dành cho bé, phụ huynh, quản trị viên và chuyên gia giáo dục.

## ✨ Tính năng chính

- 🗺️ Lộ trình học theo độ tuổi từ 3 đến 8 tuổi
- 📚 Flashcard và kho từ vựng theo chủ đề
- 🎙️ Luyện nói AI và chấm phát âm
- 🎯 Quiz tương tác
- 🎮 Mini game học tiếng Anh
- 🎁 Sao, xu, huy hiệu và rương phần thưởng
- 👨‍👩‍👧 Khu vực phụ huynh theo dõi tiến độ
- 🛠️ Trang quản trị khóa học, chủ đề, bài học, quiz và mini game
- 👩‍🏫 Cổng chuyên gia kiểm duyệt nội dung giáo dục

## 🧩 Công nghệ

| Phần | Công nghệ |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router |
| Backend | Node.js, Express, TypeScript |
| Cơ sở dữ liệu | MySQL |
| Nhận diện giọng nói | Local Whisper hoặc OpenAI Whisper API |

## 📁 Cấu trúc dự án

```text
.
├── Backend/       # REST API, xác thực, tiến độ, nội dung và quản trị
├── Frontend/      # Giao diện Web cho bé, phụ huynh, admin và chuyên gia
├── csdl.pdf       # Tài liệu thiết kế cơ sở dữ liệu
└── README.md
```

## 🚀 Chạy nhanh phiên bản Web

### Chạy toàn bộ frontend, backend và MySQL bằng Docker

Docker Compose đã có sẵn cấu trúc 3 service: `frontend`, `backend` và `db`. MySQL dùng volume riêng để dữ liệu không mất khi container restart; schema được tạo tự động và curriculum chỉ seed một lần trên database mới.

```powershell
Copy-Item .env.docker.example .env.docker
docker compose --env-file .env.docker up -d --build
```

Mở `http://localhost:8080`. Backend được proxy cùng domain qua `/api`, nên frontend không cần trỏ tới hostname `db` hoặc `backend`. Kiểm tra log bằng:

```powershell
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs -f backend
```

Nếu muốn Docker dùng đúng MySQL đang chạy trên máy Windows (thay vì MySQL container mới), chạy cấu hình local sau. Cấu hình này đọc `Backend/.env`, trỏ backend tới `host.docker.internal` và giữ dữ liệu localhost hiện tại:

```powershell
docker compose -f docker-compose.local-mysql.yml up -d --build
```

Mở `http://localhost:8081`. Không dùng đồng thời hai cấu hình cho cùng một project; nếu trước đó đã chạy cấu hình mặc định, lệnh trên sẽ thay backend sang MySQL localhost.

Trước khi deploy thật, đổi toàn bộ password/secret trong `.env.docker`. Không chạy `docker compose down -v` nếu muốn giữ dữ liệu MySQL và file upload.

### 1. Chuẩn bị cơ sở dữ liệu

Tạo database MySQL tên `kids_english_db`, sau đó cấu hình thông tin kết nối trong `Backend/.env`.

Các biến thường dùng:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=kids_english_db
PORT=5000
```

Không đưa file `.env` lên GitHub. Chỉ dùng file `.env.example` làm mẫu cấu hình.

### 2. Khởi động Backend

```powershell
cd Backend
npm install
npm run migrate:user-data
npm run dev
```

API mặc định chạy tại:

```text
http://localhost:5000/api
```

### 3. Khởi động Frontend

Mở terminal mới:

```powershell
cd Frontend
npm install
```

Tạo `Frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

Sau đó chạy:

```powershell
npm run dev
```

## ✅ Kiểm tra bản build

Frontend:

```powershell
cd Frontend
npm run build
```

Backend:

```powershell
cd Backend
npm run build
```

## 🎤 Cấu hình giọng nói

Hệ thống hỗ trợ hai lựa chọn:

- **Local Whisper**: chạy cục bộ, không cần API key.
- **OpenAI Whisper API**: tùy chọn, cấu hình trong `Backend/.env`.

Tham khảo các biến mẫu trong [Backend/.env.example](./Backend/.env.example).

## 📚 Tài liệu

- [Tài liệu cơ sở dữ liệu](./csdl.pdf)
- [Hướng dẫn Local Whisper](./Backend/LOCAL_WHISPER_SETUP.md)
- [Hướng dẫn OpenAI Whisper](./Backend/OPENAI_WHISPER_SETUP.md)

## 🔐 Lưu ý bảo mật

- Không commit `.env`, API key hoặc mật khẩu database.
- Không commit thư mục `node_modules`, `dist` hoặc file upload runtime.
- Khi triển khai thật, hãy thay đổi toàn bộ tài khoản và mật khẩu mẫu.

## 🌟 Trạng thái dự án

Dự án hiện tập trung phát triển và duy trì phiên bản Web gồm Backend và Frontend. Phiên bản Mobile đã ngừng phát triển.

### 🚀 Triển khai Web

- **Docker Compose:** dự án có sẵn Frontend, Backend và MySQL để chạy local.
- **MySQL XAMPP:** dùng `docker-compose.local-mysql.yml` để Docker Backend kết nối trực tiếp tới database `kids_english_db` đang chạy trên máy Windows.
- **Vercel:** repository đã có cấu hình Services để route `/` tới Frontend và `/api` tới Backend trong cùng một project. Khi triển khai production, Backend cần kết nối tới MySQL có địa chỉ public; Vercel không thể truy cập MySQL/XAMPP trên máy local.

Khi import repository vào Vercel, chọn framework `Services` và khai báo các Environment Variables production cho Backend: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, cùng các biến Whisper/SMTP nếu sử dụng. `DB_HOST` phải là hostname public của database đã chứa dữ liệu thật; không dùng `localhost`. Frontend đã dùng cùng domain `/api` nên không cần hard-code hostname backend.

Không commit thông tin đăng nhập, mật khẩu database hoặc file môi trường thật lên repository.

