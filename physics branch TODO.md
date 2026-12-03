# TODO

- [ ] properly implement physics
  - [x] use integration
  - [x] objects get a starting linear position, linear velocity
  - [ ] every frame total force on an object is calculated
    - [ ] find acceleration from forces plus object mass
  - [x] wait let's not be stupid here, we still want animation for the camera
    - but let's just leave it for the camera, camera only needs single shot animation
    - maybe we should just get rid of the timeline, get rid of elapsed time, and just use delta time
    - we can still pause and resume, but then just have delta time = 0


notes:

- need to actually modify the transform of an object every frame, don't just calculate what it would be
- can keep the initial transform as public properties and have private properties for the current transform