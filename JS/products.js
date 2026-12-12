const PRODUCTS = [
  {id:1,name:"Classic White Tee",category:"Tops",price:19.99,color:"#f1ede6",emoji:"👕"},
  {id:2,name:"Linen Button Shirt",category:"Tops",price:34.5,color:"#dfe8e2",emoji:"👔"},
  {id:3,name:"Slim Fit Jeans",category:"Bottoms",price:49.0,color:"#d5dde8",emoji:"👖"},
  {id:4,name:"Pleated Skirt",category:"Bottoms",price:29.9,color:"#eadbe3",emoji:"🩳"},
  {id:5,name:"Summer Dress",category:"Dresses",price:59.0,color:"#f6e2d3",emoji:"👗"},
  {id:6,name:"Evening Dress",category:"Dresses",price:89.0,color:"#e0d6ec",emoji:"👗"},
  {id:7,name:"Wool Jacket",category:"Outerwear",price:119.0,color:"#e5dccf",emoji:"🧥"},
  {id:8,name:"Canvas Sneakers",category:"Shoes",price:44.0,color:"#e9e3d3",emoji:"👟"}
];
try{PRODUCTS.push(...JSON.parse(localStorage.getItem("extraProducts")||"[]"))}catch(e){}