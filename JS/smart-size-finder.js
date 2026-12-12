const SizeFinder={
  suggest(h,w){const s=["XS","S","M","L","XL"];let i=w<55?0:w<65?1:w<78?2:w<92?3:4;if(h>185)i=Math.min(4,i+1);if(h<155)i=Math.max(0,i-1);return s[i]},
  mount(el){el.innerHTML=`<strong>Smart size finder</strong><p style="color:var(--muted);font-size:.85rem;margin:6px 0">Enter height (cm) and weight (kg)</p><input id="sf-h" type="number" placeholder="170"><input id="sf-w" type="number" placeholder="65"><button class="btn" id="sf-go">Find</button><p id="sf-out" style="margin-top:10px"></p>`;
    document.getElementById("sf-go").onclick=()=>{const h=+document.getElementById("sf-h").value,w=+document.getElementById("sf-w").value;
      document.getElementById("sf-out").textContent=h&&w?"We suggest size "+SizeFinder.suggest(h,w):"Please enter both values."}}
};