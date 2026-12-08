const poses={hello:0,curious:0,happy:1,correct:1,concentrate:2,start:2,surprised:3,hard:3,encourage:4,
  wrong:4,review:5,doubt:5,ready:5,excited:6,spinning:6,improving:6,streak:7,celebrate:7,mission:7,
  win:8,lose:9,returning:10,sleepy:10,timeout:11,sad:11,tie:6};
export function aprovinho(mood='hello',label='') {
  return '<span class="aprovinho-sprite pose-'+(poses[mood]??0)+'" '+
    (label?'role="img" aria-label="Aprovinho"':'aria-hidden="true"')+'></span>';
}
