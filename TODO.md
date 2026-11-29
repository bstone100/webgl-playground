# TODO

## Features

- [x] implement ability to move camera around with mouse and keyboard
  - [x] rotate camera spherically
    - [x] figure out the logic for rotating the camera after the camera has panned
  - [x] pan camera
  - [x] zoom camera
- [x] finish the other shapes
  - [x] add a line shape
  - [ ] cone shading can be improved by using multiple stacks of quads on the main surface
- [x] move shader code and other common code out of box.js
- [x] need a separate shader for lines, no need to do phong shading for lines, just use their color
- [ ] make other properties animatable like color
- [ ] add support for textures
- [ ] add support for more material properties like metalness
- [ ] improve cubic bezier algorithm implementation
- [ ] add UI controls for adjusting properties of an object
  - [ ] sliders for transform
  - [ ] color picker
  - [ ] change color of lights
  - [ ] animation properties
- [x] be able to select an object by clicking on it
  - [x] show an indicator in 3D of selection like a wireframe
    - [ ] do something more interesting than a wireframe
    - [x] we need to properly handle objects with children
        - [x] the wireframe should wrap the volume bounding the parent and its subtree
- [ ] add controls to create and delete primitives
- [ ] visualize lights and cameras in the scene
- [ ] be able to switch between different camera views
- [x] show world and local coordinate axes and grid planes
  - [x] axes
  - [x] grid
    - [x] 2d grid
    - [x] 3d grid
  - [ ] we need to be able to declare that things like axes are not part of the customized scene and shouldn't be serialized
  - [ ] also you shouldn't be able to select axes or grids or lines
- [ ] add support for skyboxes
- [ ] add support for exporting and importing scene to a file
- [ ] add support for shadows
- [ ] allow objects to animate their location along a bezier curve
- [ ] be able to import 3d models
- [ ] start adding physics
  - [ ] don't allow objects to go through each other
    - [ ] they should have realistic collisions based on their properties
    - [ ] so they might bounce off of each other or just stop moving
  - [ ] make objects respect gravity
  - [ ] could give objects their own gravity field and let other objects orbit them
  - [ ] make motion respect physics equations

## Bugs

- [x] after switching scenes, the home button isn't making the camera animate home
- [ ] need selected object info in the ui to update as objects are moving























