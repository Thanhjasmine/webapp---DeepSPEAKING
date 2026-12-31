// Chạy thử trên máy: npm start, rồi mở http://localhost:3000
import express from 'express';
const port = process.env.PORT || 3000;
express().use(express.static(new URL('../web', import.meta.url).pathname))
  .listen(port, () => console.log(`http://localhost:${port}`));
