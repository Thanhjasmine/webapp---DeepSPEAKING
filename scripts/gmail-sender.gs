// Gửi email cho đối tác bằng chính Gmail của chủ app. Dán vào script.google.com rồi:
// Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
// Địa chỉ /exec nhận được là MAIL_URL. Ai có địa chỉ này đều gửi được email từ Gmail của bạn, nên chỉ dán vào mục Secret của Cloudflare.
// Gmail thường gửi được 100 người mỗi ngày.
function doPost(e) {
  var ok = false;
  try {
    var m = JSON.parse(e.postData.contents);
    // Chỉ gửi đúng ba loại thư của app, mỗi lần một người nhận.
    if (/^[^\s@,;]+@[^\s@,;]+$/.test(m.to) && /^(Link chia sẻ DeepSPEAKING|Có người vừa đăng ký qua link|Bạn có [\d.]+đ hoa hồng)/.test(m.subject)) {
      MailApp.sendEmail({ to: m.to, subject: m.subject, body: m.text, name: 'DeepSPEAKING' });
      ok = true;
    }
  } catch (err) { console.error(err); }
  return ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(ContentService.MimeType.JSON);
}
