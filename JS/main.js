function renderHeader(){
  document.getElementById("site-header").innerHTML=`<header class="site"><div class="container">
  <a class="logo" href="index.html">THREADLY</a>
  <nav><a href="shop.html">Shop</a><a href="wishlist.html">Wishlist</a><a href="login.html">Account</a>
  <a href="cart.html">Cart<span class="badge" id="cart-count">0</span></a></nav></div></header>`;
  document.getElementById("site-footer").innerHTML=`<footer class="site">© ${new Date().getFullYear()} Threadly Clothing Store</footer>`;
  Cart.updateBadge();
}
function productCard(p){
  return `<div class="card"><div class="img" style="background:${p.color}">${p.emoji}</div>
  <div class="body"><div class="cat">${p.category}</div><div>${p.name}</div>
  <div class="price">$${p.price.toFixed(2)}</div>
  <button class="btn" data-add="${p.id}">Add to cart</button></div></div>`;
}
document.addEventListener("click",e=>{
  const id=e.target.dataset&&e.target.dataset.add;
  if(id){ Cart.add(+id); e.target.textContent="Added ✓"; setTimeout(()=>e.target.textContent="Add to cart",900); }
});
document.addEventListener("DOMContentLoaded",renderHeader);