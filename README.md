# Hỏi Bài

Web hỏi bài có AI tích hợp. Học sinh gõ đề (hoặc gửi ảnh đề), AI trả lời bằng tiếng Việt theo một trong ba cách:

- **Giải chi tiết**: lời giải từng bước, kết thúc bằng ô “Đáp số”.
- **Chỉ gợi ý**: mỗi lượt một gợi ý, không đưa đáp án, để học sinh tự làm.
- **Chấm bài làm**: học sinh gửi bài làm, AI chỉ ra bước đúng, bước sai và sửa lại.

Có chọn môn và lớp để AI giải đúng tầm chương trình, hiển thị công thức toán (LaTeX), bảng, mã lập trình, lưu lịch sử các bài đã hỏi ngay trên trình duyệt, giao diện sáng/tối, dùng được trên điện thoại.

Web chạy được theo hai cách:

| | GitHub Pages (trang tĩnh) | Server Node.js |
|---|---|---|
| Cần gì | Chỉ cần tài khoản GitHub, miễn phí | Máy hoặc dịch vụ hosting chạy được Node.js |
| AI | Trình duyệt gọi thẳng AI miễn phí | Server gọi AI, dùng được API key riêng |
| Giới hạn | Khoảng 1 câu / 45 giây cho mỗi người dùng, chỉ đọc chữ | Theo nhà cung cấp AI bạn chọn |
| Gửi ảnh đề bài | Không | Có, nếu model đọc được ảnh |

## Đưa lên GitHub Pages

1. Đăng nhập [github.com](https://github.com), bấm dấu **+** ở góc trên bên phải, chọn **New repository**. Đặt tên, ví dụ `hoi-bai`, chọn **Public**, rồi bấm **Create repository**.
2. Ở trang kho vừa tạo, bấm **uploading an existing file**. Kéo thả toàn bộ nội dung của thư mục dự án (gồm cả thư mục `docs`) vào, rồi bấm **Commit changes**.
3. Vào **Settings → Pages**. Ở mục **Build and deployment**, chọn **Source: Deploy from a branch**, **Branch: `main`**, thư mục **`/docs`**, rồi bấm **Save**.
4. Chờ khoảng 1–2 phút rồi tải lại trang **Settings → Pages**. Địa chỉ web hiện ở đầu trang, dạng `https://<tên-tài-khoản>.github.io/hoi-bai/`.

Sau này muốn sửa web, tải file đã sửa lên đúng vị trí cũ trong kho; GitHub tự cập nhật trang sau khoảng một phút.

Không đặt API key vào bất kỳ file nào trong `docs/`: mọi thứ trong thư mục này đều công khai. Muốn dùng API key riêng thì chạy bằng server Node.js như bên dưới.

## Chạy bằng server Node.js

Cần Node.js 18 trở lên. Không phải cài thêm gói nào.

```bash
node server.js
```

Mở http://localhost:3000.

## Kết nối AI

Phần này chỉ áp dụng khi chạy bằng server Node.js. Mặc định web dùng một endpoint miễn phí, không cần API key, nên chạy được ngay. Bản miễn phí có hai giới hạn:

- khoảng 1 câu trả lời mỗi 45 giây cho mỗi địa chỉ IP của server (web tự đếm ngược và gửi lại);
- chỉ đọc chữ, không đọc ảnh, nên nút gửi ảnh được ẩn đi.

Để bỏ hai giới hạn này, dùng API key của bất kỳ nhà cung cấp nào theo chuẩn OpenAI (`/chat/completions`): sao chép `.env.example` thành `.env` rồi điền.

| Biến | Ý nghĩa |
|---|---|
| `AI_API_URL` | Địa chỉ đầy đủ của API chat |
| `AI_API_KEY` | API key, chỉ nằm ở server |
| `AI_MODEL` | Tên model |
| `AI_VISION` | `true`/`false`: bật nút gửi ảnh. Tự bật khi đã đặt `AI_API_URL` hoặc `AI_API_KEY` |
| `PORT` | Cổng chạy web, mặc định 3000 |

Sửa `.env` xong thì chạy lại `node server.js`.

## Cấu trúc

| File | Nội dung |
|---|---|
| `docs/` | Toàn bộ trang web. GitHub Pages phát hành đúng thư mục này |
| `docs/prompts.js` | Lời dặn cho AI theo môn, lớp và ba chế độ. Sửa ở đây để đổi cách AI trả lời |
| `docs/app.js` | Giao diện chat, lịch sử, hiển thị công thức, gọi AI |
| `docs/styles.css` | Giao diện |
| `docs/vendor/` | Thư viện dùng nội bộ: marked, DOMPurify, KaTeX, font Be Vietnam Pro và Fraunces |
| `server.js` | Server Node.js: phát trang trong `docs/` và `/api/chat` (nhận câu hỏi, gọi AI bằng API key, trả lời dạng streaming) |

## Lưu ý

- Lịch sử hỏi bài lưu trong `localStorage` của trình duyệt, không gửi lên server và không đồng bộ giữa các máy.
- Web chưa có đăng nhập và chưa giới hạn số câu hỏi cho từng người. Trước khi chạy server công khai với API key trả phí, nên thêm giới hạn này để tránh bị dùng hết hạn mức.
- Bản GitHub Pages phụ thuộc vào dịch vụ AI miễn phí của Pollinations. Nếu dịch vụ này đổi chính sách hoặc ngừng hoạt động, phần hỏi đáp sẽ ngừng theo.
- AI có thể giải sai. Web đã nhắc điều này ngay dưới ô nhập.
