const Wish={
  get(){try{return JSON.parse(localStorage.getItem("wishlist"))||[]}catch(e){return []}},
  has(id){return Wish.get().includes(id)},
  toggle(id){let w=Wish.get();w=w.includes(id)?w.filter(x=>x!==id):[...w,id];localStorage.setItem("wishlist",JSON.stringify(w));return w.includes(id)}
};