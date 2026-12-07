/*!
 * ปุ่มลิงก์ "SEMed Snow Fest" สำหรับฝังในเว็บอื่น (เช่น HIS)
 *
 * <script src="https://<โดเมนเกม>/osv-button.js"
 *         data-style="floating"        floating (ลอยมุมขวาล่าง, ค่าเริ่มต้น) | pill (ปุ่มแคปซูล) | banner (การ์ด)
 *         data-name="ชื่อเล่น"          ไม่บังคับ: ใส่แล้วเข้าเกมได้ทันทีไม่ต้องกรอก (ต้องมีคู่กับ data-dept)
 *         data-dept="แผนก"             ไม่บังคับ
 *         data-site="his"              ไม่บังคับ: ป้ายบอกว่ามาจากเว็บไหน
 *         data-target="#slot"          ไม่บังคับ: วาง pill/banner ไว้ใน element นี้ (ไม่ใส่ = วางตรงตำแหน่งแท็ก script)
 *
 * แบบ floating: เอาเมาส์ชี้แล้วมีหิมะบางๆ ตก ชี้ค้างไว้หิมะจะเกาะปุ่มหนาขึ้นเรื่อยๆ และมีปุ่ม × ปิดได้ (ซ่อนเฉพาะหน้านั้น รีเฟรชหน้าแล้วปุ่มจะกลับมา ไม่เก็บข้อมูลอะไรในเครื่อง)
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
      ".wrap{position:fixed;right:20px;bottom:20px;z-index:2147483000}" +
      "a{display:flex;align-items:center;text-decoration:none;font-family:" + FONT + "}" +
      ".close{position:absolute;top:-8px;right:46px;z-index:1;display:grid;place-items:center;width:24px;height:24px;padding:0;border:2px solid #fff;border-radius:50%;background:#1f2a44;color:#fff;font:700 15px/1 Arial,sans-serif;cursor:pointer;opacity:.85;box-shadow:0 2px 6px rgba(0,0,0,.3);transition:opacity .15s,transform .15s}" +
      ".close:hover,.close:focus-visible{opacity:1;transform:scale(1.1)}" +
      ".close:focus-visible{outline:3px solid #f2c23a;outline-offset:2px}" +
      ".ball{position:relative;display:grid;place-items:center;width:62px;height:62px;border-radius:50%;font-size:34px;line-height:1;background:radial-gradient(circle at 35% 30%,#fff,#dbe8f7 70%);border:3px solid #e04a5c;box-shadow:0 8px 20px -6px rgba(20,40,90,.55)}" +
      ".label{max-width:0;overflow:hidden;white-space:nowrap;margin-right:-6px;padding:9px 0;border-radius:999px 0 0 999px;background:#1f2a44;color:#fff;font-size:14px;font-weight:700;transition:max-width .3s ease,padding .3s ease}" +
      "a:hover .label,a:focus-visible .label{max-width:220px;padding:9px 16px 9px 14px}" +
      "a:focus-visible .ball{outline:3px solid #f2c23a;outline-offset:3px}" +
      ".snow{position:absolute;left:-14px;right:-14px;top:-64px;bottom:8px;z-index:2;overflow:hidden;pointer-events:none;opacity:0;transition:opacity .45s ease;-webkit-mask-image:linear-gradient(transparent,#000 22%,#000 72%,transparent);mask-image:linear-gradient(transparent,#000 22%,#000 72%,transparent)}" +
      ".wrap:hover .snow,.wrap:focus-within .snow{opacity:1}" +
      ".f{position:absolute;top:0;border-radius:50%;background:#fff;box-shadow:0 0 0 .5px rgba(90,130,190,.55),0 0 3px rgba(90,130,190,.45);animation:fall linear infinite paused}" +
      ".wrap:hover .f,.wrap:focus-within .f{animation-play-state:running}" +
      ".cap{position:absolute;left:50%;top:-11px;width:52px;height:19px;margin-left:-26px;pointer-events:none;border-radius:50% 50% 42% 42%/85% 85% 30% 30%;background:#fff;box-shadow:inset 0 -3px 0 #e4eefa;filter:drop-shadow(0 1.5px 1.5px rgba(60,100,160,.45));transform-origin:50% 100%;transform:scale(calc(.5 + var(--lv,0) * .5),var(--lv,0))}" +
      ".cap:before,.cap:after{content:'';position:absolute;border-radius:50%;background:#fff}" +
      ".cap:before{left:7px;top:-6px;width:20px;height:15px}" +
      ".cap:after{right:8px;top:-4px;width:17px;height:13px}" +
      ".label{position:relative}" +
      ".label:before{content:'';position:absolute;left:12px;right:2px;top:0;height:calc(var(--lv,0) * 8px);background:linear-gradient(#fff,#fff) top/100% 45% no-repeat,radial-gradient(circle at 50% 0,#fff 4px,transparent 4.5px) 0 0/13px 100% repeat-x,radial-gradient(circle at 50% 0,#fff 6px,transparent 6.5px) 4px 0/23px 100% repeat-x;opacity:.95}" +
      "@keyframes fall{from{transform:translate(0,-6px)}50%{transform:translate(5px,64px)}to{transform:translate(-3px,134px)}}" +
      "@media (prefers-reduced-motion:reduce){.snow{display:none}}" +
      "@media print{.wrap{display:none}}",
    pill:
      ":host{all:initial;display:inline-block}" +
      "a{display:inline-flex;align-items:center;gap:8px;padding:10px 20px 10px 14px;border-radius:999px;text-decoration:none;color:#fff;font-family:" + FONT + ";font-size:15px;font-weight:700;background:linear-gradient(180deg,#ef5a6c,#d63a4c);border:2px solid #f2c23a;box-shadow:0 4px 0 #a52a3a,0 8px 16px -6px rgba(160,30,50,.55);transition:transform .15s ease,box-shadow .15s ease}" +
      "a:hover{transform:translateY(-1px)}" +
      "a:active{transform:translateY(3px);box-shadow:0 1px 0 #a52a3a,0 4px 10px -6px rgba(160,30,50,.55)}" +
      "a:focus-visible{outline:3px solid #f2c23a;outline-offset:3px}" +
      ".icon{font-size:22px;line-height:1;display:inline-block}",
    banner:
      ":host{all:initial;display:block;max-width:420px}" +
      "a{position:relative;display:flex;align-items:center;gap:14px;box-sizing:border-box;width:100%;padding:16px 18px;border-radius:18px;overflow:hidden;text-decoration:none;color:#fff;font-family:" + FONT + ";background:linear-gradient(160deg,#1b2d5c 0%,#36589a 60%,#6f95cf 100%);box-shadow:0 10px 24px -10px rgba(14,30,70,.7);border:2px solid #f2c23a;transition:transform .18s ease,box-shadow .18s ease}" +
      "a:hover{transform:translateY(-2px);box-shadow:0 16px 30px -12px rgba(14,30,70,.75)}" +
      "a:focus-visible{outline:3px solid #f2c23a;outline-offset:3px}" +
      ".icon{flex:none;font-size:46px;line-height:1;filter:drop-shadow(0 4px 6px rgba(0,0,0,.3))}" +
      ".text{position:relative;z-index:1;min-width:0;line-height:1.35}" +
      ".title{display:block;font-size:17px;font-weight:700}" +
      ".sub{display:block;font-size:13px;opacity:.88}" +
      ".cta{display:inline-block;margin-top:8px;padding:5px 13px;border-radius:999px;background:#e04a5c;font-size:13.5px;font-weight:700;box-shadow:0 3px 0 #a52a3a}" +
      ".snow{position:absolute;inset:0;pointer-events:none;opacity:.8;background-image:radial-gradient(2px 2px at 12% 20%,#fff 50%,transparent 51%),radial-gradient(2.5px 2.5px at 38% 70%,#fff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 62% 30%,#fff 50%,transparent 51%),radial-gradient(2px 2px at 82% 62%,#fff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 92% 18%,#fff 50%,transparent 51%);animation:fall 6s linear infinite}" +
      "@keyframes fall{from{background-position:0 -120px}to{background-position:0 120px}}",
  };
  var REDUCE = "@media (prefers-reduced-motion:reduce){*{animation:none!important}}";

  var HTML = {
    floating:
      '<span class="label">SEMed Snow Fest 🎄</span><span class="ball" aria-hidden="true">☃️<span class="cap"></span></span>',
    pill: '<span class="icon" aria-hidden="true">☃️</span>SEMed Snow Fest',
    banner:
      '<span class="snow"></span><span class="icon" aria-hidden="true">☃️</span>' +
      '<span class="text"><span class="title">SEMed Snow Fest 🎄</span>' +
      '<span class="sub">ปั้นตุ๊กตาหิมะ ส่งคำอวยพร ปาหิมะใส่เพื่อน!</span>' +
      '<span class="cta">เข้าร่วม →</span></span>',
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
    a.setAttribute("aria-label", "เปิด SEMed Snow Fest");
    a.innerHTML = HTML[style];
    root.appendChild(css);
    if (style === "floating") {
      var wrap = document.createElement("div");
      wrap.className = "wrap";
      var close = document.createElement("button");
      close.type = "button";
      close.className = "close";
      close.textContent = "×";
      close.title = "ซ่อนปุ่มนี้";
      close.setAttribute("aria-label", "ซ่อนปุ่ม SEMed Snow Fest");
      close.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (host.parentNode) host.parentNode.removeChild(host);
      });
      // หิมะบางๆ ตกรอบปุ่มตอนเอาเมาส์ชี้ (ซ่อนไว้และหยุดนิ่งเมื่อไม่ได้ชี้)
      var snow = document.createElement("span");
      snow.className = "snow";
      snow.setAttribute("aria-hidden", "true");
      var FLAKES = [
        [6, 3, 2.6, 0], [18, 2, 3.4, 1.1], [30, 4, 2.9, 0.4], [43, 2.5, 3.8, 1.9],
        [55, 3, 3.1, 0.8], [67, 2, 3.5, 2.3], [78, 3.5, 2.7, 1.4], [90, 2.5, 3.3, 0.2],
      ];
      for (var i = 0; i < FLAKES.length; i++) {
        var f = document.createElement("i");
        var k = FLAKES[i];
        f.className = "f";
        f.style.cssText = "left:" + k[0] + "%;width:" + k[1] + "px;height:" + k[1] + "px;animation-duration:" + k[2] + "s;animation-delay:-" + k[3] + "s;opacity:" + (k[1] > 3 ? 0.95 : 0.75);
        snow.appendChild(f);
      }
      // ชี้ค้างไว้ หิมะจะค่อยๆ เกาะทับปุ่มหนาขึ้น (~8 วิเต็ม) เอาเมาส์ออกแล้วค่อยๆ ละลาย
      var lv = 0, dir = 0, last = 0, raf = 0;
      var tick = function (t) {
        var dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
        last = t;
        lv = Math.max(0, Math.min(1, lv + dir * dt / (dir > 0 ? 8 : 2.5)));
        wrap.style.setProperty("--lv", lv.toFixed(3));
        if ((dir > 0 && lv < 1) || (dir < 0 && lv > 0)) raf = requestAnimationFrame(tick);
        else raf = last = 0;
      };
      var pile = function (d) {
        dir = d;
        if (!raf) raf = requestAnimationFrame(tick);
      };
      wrap.addEventListener("mouseenter", function () { pile(1); });
      wrap.addEventListener("mouseleave", function () { pile(-1); });
      wrap.appendChild(a);
      wrap.appendChild(snow);
      wrap.appendChild(close);
      root.appendChild(wrap);
    } else {
      root.appendChild(a);
    }

    var target = d.target ? document.querySelector(d.target) : null;
    if (style === "floating") document.body.appendChild(host);
    else if (target) target.appendChild(host);
    else if (script.parentNode) script.parentNode.insertBefore(host, script.nextSibling);
    else document.body.appendChild(host);
  }

  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
