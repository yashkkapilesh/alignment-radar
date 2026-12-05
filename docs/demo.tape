# Record a terminal demo with vhs (https://github.com/charmbracelet/vhs):
#   vhs docs/demo.tape
Output docs/demo.gif
Set FontSize 15
Set Width 1200
Set Height 760
Set TypingSpeed 40ms

Type "npx alignment-radar demo"
Enter
Sleep 4s
Type "clear && npx alignment-radar examples/checkout-squad.csv --redact"
Enter
Sleep 4s
Type "npx alignment-radar examples/leadership-offsite.json --card card.svg --badge -q"
Enter
Sleep 3s
