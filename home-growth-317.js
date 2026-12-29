// v317. The server and the planner use the same integer costs. No changes to stored saves.
export const HOME_MAX=100;
export function nextHome(level){
 if(!Number.isInteger(level)||level<1||level>=HOME_MAX)return null;
 if(level<5)return {wood:8*level,ore:3*level,hours:level};
 const steps=level-5;
 return {wood:36+Math.floor(steps*.8),ore:14+Math.floor(steps*.6),hours:5+Math.floor(steps/13)};
}
