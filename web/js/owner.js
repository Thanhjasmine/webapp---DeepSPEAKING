// Ai là chủ app? Bản chạy thử hỏi tài khoản Claude đang mở trang. Không hỏi được thì coi là người học.
export const owner = (async () => {
  try { return (await (await window.claude?.use('user'))?.isOwner()) === true; } catch { return false; }
})();
