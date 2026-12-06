// Question banks for the weekly games, and the seeded picks that give every crew
// its own set each week (same crew + same week = same questions for everyone).
import { rng, pick, hash } from './util.js';
import { WK } from './week.js';

export const TRIVIA = [
 ['Which planet has the most moons?',['Saturn','Jupiter','Neptune','Mars']],
 ['What is the capital of Canada?',['Ottawa','Toronto','Vancouver','Montreal']],
 ['Which element has the chemical symbol "Fe"?',['Iron','Fluorine','Lead','Tin']],
 ['How many players are on a basketball team on court?',['5','6','7','4']],
 ['Who painted "The Starry Night"?',['Vincent van Gogh','Claude Monet','Pablo Picasso','Salvador Dalí']],
 ['Which country has the most time zones (including territories)?',['France','Russia','USA','China']],
 ['What is the largest ocean on Earth?',['Pacific','Atlantic','Indian','Arctic']],
 ['In which year did the Berlin Wall fall?',['1989','1991','1985','1979']],
 ['What is the smallest prime number?',['2','1','3','0']],
 ['Which band released "Bohemian Rhapsody"?',['Queen','The Beatles','Led Zeppelin','ABBA']],
 ['What is the hardest natural substance?',['Diamond','Quartz','Titanium','Granite']],
 ['Which flag features a red maple leaf?',['Canada','Japan','Switzerland','Peru']],
 ['How many hearts does an octopus have?',['3','1','2','8']],
 ['Which language has the most native speakers?',['Mandarin Chinese','English','Spanish','Hindi']],
 ['What is the longest river in South America?',['Amazon','Paraná','Orinoco','Magdalena']],
 ['Which film won the first ever Best Picture Oscar?',['Wings','Casablanca','Gone with the Wind','Sunrise']],
 ['Mount Kilimanjaro is in which country?',['Tanzania','Kenya','Uganda','Ethiopia']],
 ['What does "www" stand for?',['World Wide Web','Wide World Web','Web World Wide','World Web Wide']],
 ['Which gas do plants absorb from the air?',['Carbon dioxide','Oxygen','Nitrogen','Helium']],
 ['Who wrote "Pride and Prejudice"?',['Jane Austen','Charlotte Brontë','Emily Dickinson','Mary Shelley']],
 ['Which is the only mammal capable of true flight?',['Bat','Flying squirrel','Sugar glider','Colugo']],
 ['What is the currency of Japan?',['Yen','Won','Yuan','Ringgit']],
 ['Which sport uses the term "love" for zero?',['Tennis','Golf','Cricket','Squash']],
 ['Which ancient wonder stood in Alexandria?',['The Lighthouse','The Colossus','The Hanging Gardens','The Mausoleum']],
 ['How many bones are in the adult human body?',['206','201','212','198']],
 ['What colour is a giraffe\'s tongue?',['Dark blue-purple','Pink','Red','Grey']],
 ['Which country gifted the Statue of Liberty to the USA?',['France','England','Spain','Italy']],
 ['What is the main ingredient in guacamole?',['Avocado','Lime','Tomato','Pea']],
 ['Which Beatle was the drummer?',['Ringo Starr','Paul McCartney','George Harrison','John Lennon']],
 ['Which desert is the largest hot desert?',['Sahara','Arabian','Gobi','Kalahari']],
 ['What is the boiling point of water at sea level in °F?',['212','200','180','100']],
 ['Which video game character is known as "the blue blur"?',['Sonic','Mega Man','Kirby','Link']],
 ['Which country has won the most FIFA World Cups?',['Brazil','Germany','Italy','Argentina']],
 ['Which organ produces insulin?',['Pancreas','Liver','Kidney','Spleen']],
 ['What is the capital of New Zealand?',['Wellington','Auckland','Christchurch','Queenstown']],
 ['Which instrument has 88 keys?',['Piano','Organ','Accordion','Harpsichord']],
];
export const PUZZLES = [
 {q:'I have keys but open no locks. I have space but no room. You can enter, but you can\'t go outside. What am I?',a:['keyboard'],h:'You\'re probably touching one right now… or its on-screen cousin.'},
 {q:'The padlock needs 4 digits: legs on a spider, sides on a hexagon, days in a week, then players on a soccer side minus ten.',a:['8671'],h:'Spider legs = 8. Hexagon sides = 6.'},
 {q:'A note on the door reads "GJSF". Shift every letter back one place in the alphabet.',a:['fire'],h:'G becomes F.'},
 {q:'What has to be broken before you can use it?',a:['egg','anegg'],h:'Breakfast.'},
 {q:'The safe dial shows: 2, 3, 5, 7, 11, ? — enter the next number.',a:['13'],h:'They are all prime.'},
 {q:'Rearrange the letters of LISTEN to get a word meaning "quiet".',a:['silent'],h:'Starts with S.'},
 {q:'The more you take, the more you leave behind. What are they?',a:['footstep','footsteps','step'],h:'Think about walking.'},
 {q:'Three hours from now it will be midnight. What time was it two hours ago? (just the hour)',a:['7','7pm','700','700pm'],h:'Midnight minus 5 hours.'},
 {q:'A carved stone reads XL + IX. Enter the answer as a number.',a:['49'],h:'XL = 40.'},
 {q:'What can travel around the world while staying in a corner?',a:['stamp','astamp','postagestamp'],h:'Look at an envelope.'},
 {q:'Forward I am heavy, backward I am not. What am I?',a:['ton'],h:'Reverse it: N-O-T.'},
 {q:'The lift panel shows 1, 1, 2, 3, 5, 8, ? — which floor next?',a:['13'],h:'Add the previous two.'},
];
export const PROMPTS = ['sun','house','fish','cat','rocket','pizza','guitar','umbrella','snowman','castle','bicycle','octopus','volcano','lighthouse','dragon','cactus','robot','hamburger','rainbow','ghost','spider','tree','car','crown'];

export function weekContent(code){
  const r = rng(code+WK);
  return { trivia: pick(TRIVIA, 8, r), puzzles: pick(PUZZLES, 3, r) };
}
export const promptFor = (code, mid) => PROMPTS[hash(code+WK+mid) % PROMPTS.length];
