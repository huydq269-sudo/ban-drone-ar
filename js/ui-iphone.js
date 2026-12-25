/**
 * Bang chi cach choi tran man hinh tren iPhone. iPhone khong cho trang web nao tu an thanh dia chi, ke ca Chrome:
 * chi con cach them game ra man hinh chinh roi mo tu bieu tuong. moHuongDan(cua) dung bang va mo len.
 */
const NET = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const CHIA = `<svg ${NET}><path d="M12 15V3m-4 4 4-4 4 4M8 10H6v11h12V10h-2"/></svg>`;
const THEM = `<svg ${NET}><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>`;
const HINH = '<img src="./assets/icon-180.png" alt="">';

/** Moi trinh duyet de nut Chia se mot cho. trong: dang mo trong Zalo, Facebook, o do khong co muc them ra man hinh chinh */
export function loiChi(ua) {
  if (/FBAN|FBAV|Instagram|Zalo|Line\//i.test(ua)) return { trong: true, dau: 'Mở link này bằng <b>Safari</b> hoặc <b>Chrome</b> trước, rồi bấm nút <b>Chia sẻ</b>' };
  if (/CriOS|EdgiOS|FxiOS/.test(ua)) return { trong: false, dau: 'Bấm nút <b>Chia sẻ</b> ở cạnh thanh địa chỉ' };
  return { trong: false, dau: 'Bấm nút <b>Chia sẻ</b>. Không thấy thì bấm dấu <b>•••</b> trước' };
}

export function moHuongDan(cua = window) {
  const tl = cua.document;
  let man = tl.getElementById('screen-iphone');
  if (!man) {
    man = tl.createElement('section');
    man.id = 'screen-iphone';
    man.className = 'screen screen-modal';
    man.setAttribute('aria-label', 'Cách chơi tràn màn hình trên iPhone');
    const buoc = (hinh, chu) => `<li><span class="ip-hinh">${hinh}</span><span>${chu}</span></li>`;
    man.innerHTML = `<div class="modal-panel"><h2 class="modal-title">TRÀN MÀN HÌNH</h2><ol class="ip-buoc">
${buoc(CHIA, loiChi(cua.navigator.userAgent).dau)}
${buoc(THEM, 'Kéo xuống, chọn <b>Thêm vào Màn hình chính</b>, bấm <b>Thêm</b>')}
${buoc(HINH, 'Ra màn hình chính, mở game từ biểu tượng <b>Săn Rồng</b>')}
</ol><p class="modal-text ip-nho">Làm một lần là xong. Chơi 2 người thì bấm VÀO PHÒNG rồi nhập 4 số.</p>
<div class="modal-actions"><button type="button" class="btn-primary">ĐÃ HIỂU</button></div></div>`;
    man.querySelector('button').addEventListener('click', () => { man.hidden = true; man.classList.remove('is-active'); });
    tl.getElementById('ui').append(man);
  }
  man.hidden = false;
  man.classList.add('is-active');
}
