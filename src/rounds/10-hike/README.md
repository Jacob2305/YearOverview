# Round 10: The GPS Is Out (hike)
The holder walks a hiker through seeded mazes in the dark (only a small light circle is visible) using the D-pad or swipes; teammates see the full map (TeammateView) with landmarks and talk them to the ⛺.
Score = round(100 x (mazesDone + bestProgressInCurrentMaze) / mazeCount); progress = 1 - pathDistToGoal / startDistToGoal, never decreasing.
Edit `content.ts` for maze sizes/count, landmark emojis + names and how many per maze, light radius, darkness, D-pad repeat speed, swipe distance, and all text.
Maze generation (recursive backtracker) + landmarks live in `maze.ts`, shared by the Game and the TeammateView so both phones build the identical maze from the seed.
