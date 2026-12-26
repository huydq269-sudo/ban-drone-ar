/** Luong rieng (Web Worker) tinh san cac am cua audio.js de man hinh khong khung. Nhan ten am thi tinh am do truoc. */
import { TEN_TIENG, tinhTieng } from './audio.js';

// Hai canh tay la vu khi mac dinh nen tinh truoc cung tieng no va tieng vo canh
const GAP = ['set0', 'lua0', 'no', 'vay-canh', 'vay-ong', 'set1', 'lua1', 'set2', 'set3'];
const hang = [...GAP, ...TEN_TIENG.filter((t) => !GAP.includes(t))];

onmessage = ({ data }) => {
  const i = hang.indexOf(data);
  if (i > 0) hang.unshift(...hang.splice(i, 1));
};

function lam() {
  const ten = hang.shift();
  if (ten === undefined) { postMessage({ xong: true }); return; }
  const { L, R } = tinhTieng(ten);
  postMessage({ ten, L, R }, [L.buffer, R.buffer]);
  setTimeout(lam, 0); // nhuong mot nhip de doc loi xin tinh truoc
}
lam();
