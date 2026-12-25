/** Man hinh phong choi va bang dong doi. createDoiUI() -> { on, hien(buoc, tin), an, hud(state, mat), ketQua } */
import { veQR } from './net/ma-qr.js';

const HINH = (phai) => `<svg class="phong-hinh" viewBox="0 0 270 118" aria-hidden="true"><path d="M85 34V10m-7 8 7-9 7 9M185 34V10m-7 8 7-9 7 9" fill="none" stroke="#5af5ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
${[0, 1].map((i) => `<g transform="translate(${85 + i * 100} 0)" fill="${i === phai ? '#ff9a3c' : '#5b7f92'}"><circle cy="56" r="12"/><path d="M-24 98q0-26 24-26t24 26z"/><rect x="-6" y="37" width="12" height="7" rx="2"/></g><text x="${85 + i * 100}" y="115" text-anchor="middle" font-size="14" font-weight="800" fill="${i === phai ? '#ffd08a' : '#9fc4d3'}">${i === phai ? 'BẠN' : 'BẠN KIA'}</text>`).join('')}</svg>`;

const DOI_DIEN = `<svg class="phong-hinh" viewBox="0 0 270 118" aria-hidden="true"><path d="M112 48h46m-9-6 9 6-9 6M121 42l-9 6 9 6" fill="none" stroke="#5af5ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
${[0, 1].map((i) => `<g transform="translate(${62 + i * 146} 0)" fill="${i ? '#ff8a5e' : '#4fd8ea'}"><circle cy="26" r="12"/><path d="M-22 78q0-36 22-36t22 36z"/><rect x="${i ? -34 : 24}" y="40" width="10" height="17" rx="2"/></g><text x="${62 + i * 146}" y="100" text-anchor="middle" font-size="14" font-weight="800" fill="${i ? '#ffb99d' : '#9ff3ff'}">${i ? 'BẠN KIA' : 'BẠN'}</text>`).join('')}<text x="135" y="36" text-anchor="middle" font-size="14" font-weight="800" fill="#d9fbff">2 đến 4 m</text></svg>`;

export function createDoiUI() {
  const nghe = new Map(), phat = (ten, v) => nghe.get(ten)?.(v), uiGoc = document.getElementById('ui'), hudGoc = document.getElementById('screen-hud');
  const man = document.createElement('section'); man.id = 'screen-phong'; man.className = 'screen screen-modal'; man.hidden = true; man.setAttribute('aria-label', 'Chơi hai người');
  const bang = document.createElement('div'); bang.className = 'modal-panel'; man.append(bang); uiGoc?.append(man);
  const nutMenu = document.createElement('button'); nutMenu.type = 'button'; nutMenu.id = 'btn-doi'; nutMenu.className = 'btn-secondary btn-doi'; nutMenu.textContent = 'CHƠI 2 NGƯỜI';
  document.querySelector('#screen-menu .menu-actions')?.append(nutMenu); nutMenu.addEventListener('click', () => phat('chon'));
  const banHud = document.createElement('div'); banHud.className = 'ban-hud'; banHud.hidden = true; banHud.innerHTML = '<span></span><div class="slim-bar"><div class="slim-bar-fill"></div></div><b></b>';
  const guc = document.createElement('div'); guc.className = 'guc-lop'; guc.hidden = true; guc.innerHTML = '<strong>BẠN BỊ HẠ!</strong><b></b><span>Đồng đội đang giữ trận</span>'; hudGoc?.append(banHud, guc);
  const chuBan = banHud.children[0], thanh = banHud.querySelector('.slim-bar-fill'), soBan = banHud.children[2], soGuc = guc.children[1]; let nho = '', nhoGuc = -1;

  const nut = (kieu, chu, ten) => `<button type="button" class="btn-${kieu}" data-lam="${ten}">${chu}</button>`;
  const cum = (...n) => `<div class="modal-actions">${n.join('')}</div>`;
  const MAU = {
    chon: () => `<h2 class="modal-title">CHƠI 2 NGƯỜI</h2><p class="modal-text">Một máy chọn kiểu chơi,<br>máy kia bấm VÀO PHÒNG.</p>${cum(nut('primary', 'CÙNG BẮN QUÁI', 'tao'), nut('primary nut-dau', 'SO TÀI', 'taoDau'), nut('secondary', 'VÀO PHÒNG', 'nhap'), nut('ghost', 'QUAY LẠI', 'veNha'))}`,
    dangTao: () => `<div class="loader-ring"></div><h2 class="modal-title">Đang tạo phòng</h2>${cum(nut('ghost', 'HUỶ', 'huy'))}`,
    tao: (t) => `<p class="modal-text">Bạn kia mở camera quét mã này, hoặc vào game chọn VÀO PHÒNG rồi nhập số</p><div class="phong-hang"><canvas class="phong-qr" aria-label="Mã vào phòng ${t.ma}"></canvas><div class="phong-ma">${t.ma}</div></div><div class="phong-cho">Đang chờ bạn kia</div>${cum(nut('ghost', 'HUỶ', 'huy'))}`,
    nhap: () => `<h2 class="modal-title">NHẬP SỐ PHÒNG</h2><p class="modal-text">4 số hiện trên máy bạn kia</p><input class="phong-nhap" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="0000" aria-label="Số phòng">${cum(nut('primary', 'VÀO', 'vao'), nut('ghost', 'QUAY LẠI', 'chon'))}`,
    dangNoi: (t) => `<div class="loader-ring"></div><h2 class="modal-title">Đang nối hai máy</h2><p class="modal-text">Phòng ${t.ma}. Khác wifi thì lâu hơn vài giây.<br>Máy hỏi camera thì bấm Cho phép.</p>${cum(nut('ghost', 'HUỶ', 'huy'))}`,
    sanSang: (t) => t.dau ? `<h2 class="modal-title phong-tot">ĐÃ NỐI! SO TÀI</h2>${DOI_DIEN}<p class="modal-text">Đứng <strong>đối diện</strong> nhau, chĩa máy vào bạn kia. Tâm nằm trên người là trúng, nấp kín là thoát.</p><p class="phong-luu-y">Người đứng xem nên mặc áo khác màu hai bạn. Đi chậm, đừng chạy.</p>${t.vong ? '<p class="phong-luu-y">Hai máy khác mạng nên đi đường vòng, hình bạn kia hơi trễ một chút.</p>' : ''}${cum(nut('primary', 'SẴN SÀNG', 'sanSang'), nut('ghost', 'RỜI PHÒNG', 'huy'))}` : `<h2 class="modal-title phong-tot">ĐÃ NỐI!</h2>${HINH(t.chu ? 0 : 1)}<p class="modal-text">Bạn đứng bên <strong>${t.chu ? 'TRÁI' : 'PHẢI'}</strong>, cách nhau một sải tay. Hai người quay mặt cùng một hướng.</p>${t.vong ? '<p class="phong-luu-y">Hai máy khác mạng nên đi đường vòng, hình bạn kia hơi trễ một chút.</p>' : ''}${cum(nut('primary', 'SẴN SÀNG', 'sanSang'), nut('ghost', 'RỜI PHÒNG', 'huy'))}`,
    choBan: () => `<h2 class="modal-title phong-tot">BẠN ĐÃ SẴN SÀNG</h2><div class="phong-cho">Chờ bạn kia bấm SẴN SÀNG</div>${cum(nut('ghost', 'RỜI PHÒNG', 'huy'))}`,
    taiNhan: () => `<h2 class="modal-title">Đang tải bộ nhận người</h2><p class="modal-text">Chỉ lâu ở lần đầu, khoảng 19 MB</p><div class="phong-tai"><i></i></div><div class="phong-cho"><span class="phong-phan">0%</span></div>${cum(nut('ghost', 'RỜI PHÒNG', 'huy'))}`,
    dem: (t) => `<p class="modal-text">${t.dau ? 'Chĩa máy vào bạn kia' : 'Chĩa máy thẳng trước mặt, cùng hướng với bạn kia'}</p><div class="phong-dem">${t.so}</div>`,
    loi: (t) => `<div class="error-bar"></div><h2 class="modal-title">${t.tua}</h2><p class="modal-text">${t.chu}</p>${cum(t.thuLai ? nut('primary', 'THỬ LẠI', t.thuLai) : '', nut(t.thuLai ? 'ghost' : 'primary', 'MÀN HÌNH CHÍNH', 'veNha'))}`,
  };
  bang.addEventListener('click', (e) => { const b = e.target.closest('[data-lam]'); if (!b) return; e.stopPropagation(); phat(b.dataset.lam, b.dataset.lam === 'vao' ? bang.querySelector('.phong-nhap')?.value : undefined); });
  bang.addEventListener('input', (e) => { const o = e.target; o.value = o.value.replace(/\D/g, '').slice(0, 4); if (o.value.length === 4) { o.blur(); phat('vao', o.value); } });
  bang.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') phat('vao', bang.querySelector('.phong-nhap')?.value); });

  return {
    on(ten, cb) { nghe.set(ten, cb); },
    hien(buoc, tin = {}) { man.hidden = false; man.classList.add('is-active'); bang.innerHTML = MAU[buoc](tin); if (buoc === 'tao') veQR(bang.querySelector('canvas'), tin.link); if (buoc === 'nhap') bang.querySelector('input').focus(); man.dataset.buoc = buoc; },
    tienDo(v) { const i = bang.querySelector('.phong-tai i'), c = bang.querySelector('.phong-phan'); if (i) i.style.transform = `scaleX(${v})`; if (c) c.textContent = v >= 1 ? 'Đang khởi động' : `${Math.round(v * 100)}%`; },
    an() { man.hidden = true; man.classList.remove('is-active'); bang.textContent = ''; man.dataset.buoc = ''; },
    /** Chi cham vao trang khi so doi */
    hud(state, mat) {
      const b = state?.ban, g = b ? Math.ceil(state.guc) : 0, khoa = b ? `${Math.ceil(b.hp)}|${Math.ceil(b.guc)}|${mat ? 1 : 0}` : '';
      if (khoa !== nho) {
        nho = khoa; banHud.hidden = !b;
        if (b) { const n = Math.ceil(b.guc); banHud.classList.toggle('is-guc', n > 0); banHud.classList.toggle('is-mat', Boolean(mat)); chuBan.textContent = mat ? 'Đang nối lại' : n ? 'Bạn kia bị hạ, dậy sau' : 'Bạn kia'; soBan.textContent = n ? `${n}s` : String(Math.ceil(b.hp)); thanh.style.transform = `scaleX(${Math.max(0, b.hp) / b.maxHp})`; }
      }
      if (g !== nhoGuc) { nhoGuc = g; guc.hidden = !g; soGuc.textContent = g ? String(g) : ''; }
    },
    ketQua(ca) { const w = document.getElementById('over-win'); if (w) w.textContent = ca ? 'Hai bạn đã hạ Long Thần Cơ Khí' : 'Bạn đã hạ Long Thần Cơ Khí'; },
  };
}
