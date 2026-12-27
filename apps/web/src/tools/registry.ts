import {Link2,QrCode} from 'lucide-react';
export const tools = [
  {id:'url-shortener',title:'URL Shortener',route:'/tools/url-shortener',icon:Link2,cost:1},
  {id:'qr-generator',title:'QR Generator',route:'/tools/qr-generator',icon:QrCode,cost:1}
] as const;
export type ToolId=typeof tools[number]['id'];
