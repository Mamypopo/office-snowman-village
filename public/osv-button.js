/*!
 * ปุ่มลิงก์ "หมู่บ้านตุ๊กตาหิมะ" สำหรับฝังในเว็บอื่น (เช่น HIS)
 *
 * <script src="https://<โดเมนเกม>/osv-button.js"
 *         data-style="floating"        floating (ลอยมุมขวาล่าง, ค่าเริ่มต้น) | pill (ปุ่มแคปซูล) | banner (การ์ด)
 *         data-name="ชื่อเล่น"          ไม่บังคับ: ใส่แล้วเข้าเกมได้ทันทีไม่ต้องกรอก (ต้องมีคู่กับ data-dept)
 *         data-dept="แผนก"             ไม่บังคับ
 *         data-site="his"              ไม่บังคับ: ป้ายบอกว่ามาจากเว็บไหน
 *         data-target="#slot"          ไม่บังคับ: วาง pill/banner ไว้ใน element นี้ (ไม่ใส่ = วางตรงตำแหน่งแท็ก script)
 *         async></script>
 *
 * ใช้ Shadow DOM จึงไม่ชนกับ CSS ของเว็บที่ฝัง และไม่ส่ง/เก็บข้อมูลอะไรออกไป
 */
(function () {
  "use strict";
  var script = document.currentScript;
  if (!script) return;
  var d = script.dataset || {};
  var style = d.style === "pill" || d.style === "banner" ? d.style : "floating";

  // ลิงก์เกม = โดเมนเดียวกับไฟล์สคริปต์นี้
  var origin;
  try {
    origin = new URL(script.src).origin;
  } catch (e) {
    return;
  }
  var params = new URLSearchParams();
  if (d.name && d.dept) {
    params.set("name", d.name.trim().slice(0, 40));
    params.set("dept", d.dept.trim().slice(0, 40));
  }
  if (d.site) params.set("from", d.site.trim().slice(0, 40));
  var qs = params.toString();
  var href = origin + "/" + (qs ? "?" + qs : "");

  var FONT = '"Prompt","Kanit","Sarabun","Leelawadee UI",Tahoma,sans-serif';
  var CSS = {
    floating:
      ":host{all:initial}" +
      "a{position:fixed;right:20px;bottom:20px;z-index:2147483000;display:flex;align-items:center;text-decoration:none;font-family:" + FONT + "}" +
      ".ball{position:relative;display:grid;place-items:center;width:62px;height:62px;border-radius:50%;font-size:34px;line-height:1;background:radial-gradient(circle at 35% 30%,#fff,#dbe8f7 70%);border:3px solid #e04a5c;box-shadow:0 8px 20px -6px rgba(20,40,90,.55);animation:bob 2.2s ease-in-out infinite}" +
      ".badge{position:absolute;top:-6px;right:-8px;padding:2px 7px;border-radius:999px;background:#f2c23a;color:#5a3a00;font-size:11px;font-weight:800;box-shadow:0 2px 4px rgba(0,0,0,.2)}" +
      ".label{max-width:0;overflow:hidden;white-space:nowrap;margin-right:-6px;padding:9px 0;border-radius:999px 0 0 999px;background:#1f2a44;color:#fff;font-size:14px;font-weight:700;transition:max-width .3s ease,padding .3s ease}" +
      "a:hover .label,a:focus-visible .label{max-width:220px;padding:9px 16px 9px 14px}" +
      "a:focus-visible .ball{outline:3px solid #f2c23a;outline-offset:3px}" +
      "@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}" +
      "@media print{a{display:none}}",
    pill:
      ":host{all:initial;display:inline-block}" +
      "a{display:inline-flex;align-items:center;gap:8px;padding:10px 20px 10px 14px;border-radius:999px;text-decoration:none;color:#fff;font-family:" + FONT + ";font-size:15px;font-weight:700;background:linear-gradient(180deg,#ef5a6c,#d63a4c);border:2px solid #f2c23a;box-shadow:0 4px 0 #a52a3a,0 8px 16px -6px rgba(160,30,50,.55);transition:transform .15s ease,box-shadow .15s ease}" +
      "a:hover{transform:translateY(-1px)}" +
      "a:active{transform:translateY(3px);box-shadow:0 1px 0 #a52a3a,0 4px 10px -6px rgba(160,30,50,.55)}" +
      "a:focus-visible{outline:3px solid #f2c23a;outline-offset:3px}" +
      ".icon{font-size:22px;line-height:1;display:inline-block;animation:wiggle 2.4s ease-in-out infinite}" +
      "@keyframes wiggle{0%,80%,100%{transform:rotate(0)}85%{transform:rotate(-14deg)}90%{transform:rotate(12deg)}95%{transform:rotate(-6deg)}}",
    banner:
      ":host{all:initial;display:block;max-width:420px}" +
      "a{position:relative;display:flex;align-items:center;gap:14px;box-sizing:border-box;width:100%;padding:16px 18px;border-radius:18px;overflow:hidden;text-decoration:none;color:#fff;font-family:" + FONT + ";background:linear-gradient(160deg,#1b2d5c 0%,#36589a 60%,#6f95cf 100%);box-shadow:0 10px 24px -10px rgba(14,30,70,.7);border:2px solid #f2c23a;transition:transform .18s ease,box-shadow .18s ease}" +
      "a:hover{transform:translateY(-2px);box-shadow:0 16px 30px -12px rgba(14,30,70,.75)}" +
      "a:focus-visible{outline:3px solid #f2c23a;outline-offset:3px}" +
      ".icon{flex:none;font-size:46px;line-height:1;filter:drop-shadow(0 4px 6px rgba(0,0,0,.3));animation:hop 1.6s ease-in-out infinite}" +
      ".text{position:relative;z-index:1;min-width:0;line-height:1.35}" +
      ".title{display:block;font-size:17px;font-weight:700}" +
      ".sub{display:block;font-size:13px;opacity:.88}" +
      ".cta{display:inline-block;margin-top:8px;padding:5px 13px;border-radius:999px;background:#e04a5c;font-size:13.5px;font-weight:700;box-shadow:0 3px 0 #a52a3a}" +
      ".snow{position:absolute;inset:0;pointer-events:none;opacity:.8;background-image:radial-gradient(2px 2px at 12% 20%,#fff 50%,transparent 51%),radial-gradient(2.5px 2.5px at 38% 70%,#fff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 62% 30%,#fff 50%,transparent 51%),radial-gradient(2px 2px at 82% 62%,#fff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 92% 18%,#fff 50%,transparent 51%);animation:fall 6s linear infinite}" +
      "@keyframes hop{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-5px) rotate(3deg)}}" +
      "@keyframes fall{from{background-position:0 -120px}to{background-position:0 120px}}",
  };
  var REDUCE = "@media (prefers-reduced-motion:reduce){*{animation:none!important}}";

  var HTML = {
    floating:
      '<span class="label">หมู่บ้านตุ๊กตาหิมะ 🎄</span><span class="ball" aria-hidden="true">☃️<span class="badge">ใหม่</span></span>',
    pill: '<span class="icon" aria-hidden="true">☃️</span>ปั้นตุ๊กตาหิมะ',
    banner:
      '<span class="snow"></span><span class="icon" aria-hidden="true">☃️</span>' +
      '<span class="text"><span class="title">หมู่บ้านตุ๊กตาหิมะ 🎄</span>' +
      '<span class="sub">ปั้นตุ๊กตาของคุณ ส่งคำอธิษฐาน ปาหิมะใส่เพื่อน!</span>' +
      '<span class="cta">เข้าหมู่บ้าน →</span></span>',
  };

  function mount() {
    var host = document.createElement("osv-snow-button");
    var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    var css = document.createElement("style");
    css.textContent = CSS[style] + REDUCE;
    var a = document.createElement("a");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    a.setAttribute("aria-label", "เข้าหมู่บ้านตุ๊กตาหิมะ");
    a.innerHTML = HTML[style];
    root.appendChild(css);
    root.appendChild(a);

    var target = d.target ? document.querySelector(d.target) : null;
    if (style === "floating") document.body.appendChild(host);
    else if (target) target.appendChild(host);
    else if (script.parentNode) script.parentNode.insertBefore(host, script.nextSibling);
    else document.body.appendChild(host);
  }

  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
