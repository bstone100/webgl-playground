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
- [x] show coordinate axes and grid planes
  - [ ] local axes and grid for each object
  - [x] axes
  - [x] grid
    - [x] 2d grid
    - [x] 3d grid
  - [ ] we need to be able to declare that things like axes are not part of the customized scene and shouldn't be serialized
  - [x] also you shouldn't be able to select axes or grids or lines
- [ ] add support for skyboxes
- [ ] add support for exporting and importing scene to a file
- [ ] add support for shadows
- [ ] allow objects to animate their location along a bezier curve
- [ ] be able to import 3d models
- [ ] start adding physics
  - [ ] don't allow objects to go through each other
    - [ ] they should have realistic collisions based on their properties
    - [ ] so they might bounce off of each other or just stop moving
  - [x] make objects respect gravity
    - [x] add damping, I forgot to do that
    - [x] make the balls bounce
    - [x] make the balls bounce off of each other
        - [x] objects need a starting velocity pointing in some direction
        - [x] objects need to bounce in the correct direction
                - [x] off of a flat ground the new velocity is the contact velocity reflected about the up vector
                - [x] in general you need to reflect about the surface normal at the point of contact
        - [ ] make collision account for mass and/or momentum
                - [ ] right now if a sphere at rest is hit by one in motion, it won't start moving again, but in real life it could, depending on its mass and the mass and velocity of the other sphere
        - [x] right now only one of the spheres is being impacted by a sphere-sphere collision, this is because we are intentionally moving the sphere out of the intersection
                - [x] but it would be more accurate to first run the intersection code on the other sphere before adjusting either sphere's position
    - [x] right now the ball motion is inaccurate because the balls aren't rolling after they stop bouncing
        - [x] the spheres need angular velocity, need to learn how this works
        - [ ] we need to add a quaternion class to accurately represent continuous rotation
        - [ ] we need to represent the friction of a surface as a force or torque
        - [x] we need to be able to apply a texture to a sphere so that we can tell if it's rotating properly
                - [x] make this actually work properly
                - [ ] change how the sphere vertices are built to a different strategy
                - [ ] need normal maps as well
        - [x] we need to accurately check intersection between sphere and box instead of using aabb of sphere
                - [ ] generalized box intersection is more complicated
        - [x] there needs to be a period where the balls roll but don't bounce
  - [ ] could give objects their own gravity field and let other objects orbit them
  - [x] make motion respect physics equations
  - [ ] implement ability to generate forces other than gravity
  - [ ] make motion respect all forces acting on object
  - [ ] make spheres be able to bounce, depending on their bounciness/elasticity/whatever
  - [ ] we gotta get some shadows going on our spheres
  - [ ] allow spheres to be rendered as a wireframe
    - [ ] we should reuse the same indices to make a wireframe
  - [x] add walls for spheres to bounce off of
- [ ] be able to define a boundary volume in which the camera is allowed to travel
- [ ] add 3D manipulators for moving, rotating, scaling objects
  - [ ] for moving, the object usually gets coordinate axes positioned on its aabb
    - [ ] then you can drag the axis to move the object along the axis
    - [ ] the position of these axes could be in local space or world space, and we might want to have both options
  - [ ] also for moving, there can be a 2D grid that the user can drag to move the object in a plane
    - [ ] these planes also depend on if this based on the local or world aabb of the object
  - [ ] for rotating, I've seen arc shaped manipulators, I like what PlayCanvas has with a gimbal, I like some aspects of the PlayCanvas manipulators
    - [ ] you definitely need snapping for snapping to 90 degree angles and surfaces
- [ ] I want to add warping physics for spheres like the physics in agario for a cell swallowing another cell
  - [ ] I really want to see the exact agario physics emulated in 3D
  - [ ] need to study agario physics in slowmo
- [ ] need to be able to make terrains like hills
- [x] add a play button that starts the game
  - [x] animations and physics won't start until this is pressed
  - [x] this will be t = 0 for animations
  - [x] you should be able to pause the game, that would freeze t
  - [x] you should be able to scrub through the timeline, meaning rewind and fast forward, that just adjusts t
- [ ] make timeline more powerful
  - [ ] clean up the ui and make the buttons disabled state in sync with each other
  - [ ] the timeline should probably have a row for each item that has keyframes
  - [ ] when you scrub to a time in the timeline, and then you change an object's transform using a manipulator, that should add or update the keyframe at that time for that object, probably
- [x] add an fps counter
- [ ] do some profiling, see what is slowest
  - [x] I suspect we are not efficiently feeding info to the shaders
    - [x] see if we should use VBO
    - [ ] investigate the most optimized approach for shading large amounts of objects
    - [x] it seems like we should only need to load a pair of vertex/fragment shaders once
        - [x] refactor code to make only one instance of shader programs and textures
  - [ ] we are probably doing many unnecessary matrix operations per frame
    - [ ] we can optimize Mat4.times to do no op if either operand is identity
    - [ ] we should be caching the result of getWorldTransform(), at least during one frame
        - [ ] the value could get changed within frames, but it should still be cached
  - [ ] matrix multiply is taking the most self time, as was to be expected
  - [ ] I notice when I leave gravity spheres running for a while, the fps starts to go down after a while, and then it fluctuates in cycles
    - [ ] I wonder if this is due to garbage collection cycles, since we probably create a bunch of garbage every frame with our extensive usage of classes
- [ ] add a paddle that the user can control and balls can bounce off of
  - [ ] could start with a flat box that the user can move around the xz plane within a boundary using their mouse
  - [ ] we will need there to be a new control mode during game mode where the camera is moved differently and the inputs can do their own thing

## Bugs

- [x] after switching scenes, the home button isn't making the camera animate home
- [ ] need selected object info in the ui to update as objects are moving
- [x] don't allow objects to bounce forever, giving the appearance of vibration
- [ ] there are sometimes instances where the camera goes crazy and we lose visibility of the scene
- [ ] issue with phong shader, I'm seeing some light on surfaces that should be receiving none

I can reproduce this camera bug every time by after the scene loads, put cursor in top half of viewport, zoom out, then press down left mouse button and move cursor, the camera will fly away and you lose the scene.


## Brainstorming

- start defining the difference between being an editor of a scene and being a player in the scene
- as an editor you would be able to move any object around, but as a player you would only be able to move objects around that the editor wants you to

editor mode:
- move camera around mainly using click and drag of mouse
- physics are not activated, so objects can be placed in the sky and they will stay there

player mode:
- move around using AWSD and look around using mouse
- physics are activated, so objects in the sky will start falling to the ground at t = 0
  - that means the editor needs to be able to define what the ground is
  - I think we need to give all objects physical properties

note: the timeline is a tool for editor mode, it lets you move around time and look at things and will presumably be how you design animations for things, unless you do that programmatically. 

question: is it more performant to drive an animation using shader code vs cpu code?
I don't think so for when you're transforming a whole object because the interpolated transform of the object should only be calculated once for the object, not once for each vertex. But if you wanted to animate the mesh of an object, like animating an object becoming warped or dented, then you would need to interpolate the values of some vertices themselves. And in that case it may be significantly faster to do the warping in the vertex shader rather than modifying the vertices from the cpu. An example of warping could be when an object causes damage to another object, like a baseball being thrown at a wall and causing a dent in the wall.

question: if there is a keyframe animation system as well as a physics engine, can an object both have a keyframe animation and also be responsive to physics?
I think the answer is that some objects are immobile and are just responsive to external forces, and some objects can move themselves and pruduce internal forces. In real life of course it's all physics, there are no keyframe animations, but I think in a game, it would make sense for mobile objects to have an internal kinematics tree that animates using keyframe animations, and then the object as a whole can be responsive to physics. For example, a baseball is immobile, its motion comes from being thrown or hit, so external forces being applied to it. Whereas a batter's swing is a keyframe animation, but once the ball collides with the bat, it applies an external force to the batter's whole kinematic tree. A kinematic tree can be moved most easily when forces are applied to its leaf nodes. It takes more force to move an object by pushing its center of mass than it does to push on a leaf or branch, or hand or arm. So, I think the answer comes down to whether an object is able to convert its own energy into motion or not. A train, car, person, or animal use energy to make motion, and this motion can be done in a controlled path, via a train track, steering wheel, or brain, so this type of motion can be simulated using keyframes. Projectiles like balls and bullets are at rest until they are acted on by some force, so their motion should be simulated using physics equations. When a train is derailed, the train was following a controlled path until an external force acted on it, so it's motion is a function of both a keyframe animation and external forces.

how does angular velocity work?
Well more specifically how does it affect overall motion of a sphere. Well we know from throwing a baseball that the path the ball takes is a function of the release point, release linear velocity, and release angular velocity. Release point is where the ball is in 3d space when the pitcher's hand stops touching the ball. Release linear velocity is caused by the whip of the forearm, and the linear speed at which the hand is moving before the hand stop stouching the ball. Release angular velocity is caused by how the fingers are gripping the ball and the direction the wrist is moving. More specifically, I think the fingers are applying a drag or friction force to only part of the ball, so for example during the release of a four seam fastball, the pointer finger and middle finger are applying friction to the top of the ball during a period when the thumb has been released from the underside of the ball, so the bottom of the ball gets the full linear force of the throw, while the top of the ball has less force applied, and that combination causes the ball to have backspin during the motion, or in other words the ball is rotating about x axis at a certain angular velocity. Now, let's say the ball has been released with some angular velocity, I don't think that this would have any impact on the path of ball in the absence of air resistance. Let me briefly side track to what happens when a ball with some initial angular velocity is dropped onto the ground. I think the linear velocity vector that the ball takes on after the bounce is highly influenced by the rotational velocity at the point of contact. For example, if the ball is dropped from position (0, 5, 0), with (0, 0, 0) linear velocity and (0, 0, 2pi) rotational velocity, which is 1 rotation per second or 60 rpm, I am pretty confident that upon hitting the ground for the first time, the ball would gain some linear velocity in the z direction, so the ball would proceed to bounce forward along the z axis, even though it was dropped straight down. So, I wonder, how do we calculate how much linear velocity gains are caused by angular velocity at contact. I think that the rotational velocity can completely overpower the linear velocity, meaning that if the linear velocity in the z direction was +5 units/second, but the rotational velocity about the x axis was -10pi (300 rpm clockwise about x), I think that the ball might bounce straight up or even backward on the z axis instead of continuing forward on the +z axis. 


## Manifesting

Stop worrying about coming up with game ideas.
They will come naturally as the editor and engine develop.
If you try to come up with game ideas now, you're imagination will be limited by the current state of the editor and engine.
The closer the game engine comes to being able to simulate the world, the more games you will be able to make using it.
For example, after I implement gravity, there will be so many more games I could make than before I implement gravity.

Don't compare yourself to other programmers.

You don't need to worry about web technology becoming obsolete. It won't because the web cannot be shut down, and the web protocols cannot be changed. There are over 1 billion web servers distributed around the world. They all use TCP/IP and HTTP to serve HTML, CSS, and JavaScript. You can't make changes to 1 billion web servers. This applies to other technologies that web servers rely on, including C and C++, which the web server operating systems are written in.

Time heals all.

It's fun to just make up your own physics equations.


## Notes

Damn I didn't realize how much code was in the agario client, no wonder the website is so slow. I see one file with over 100k lines of javascript. This is the first time I've ever actually looked at the agario source code. I see they user shaders which is what I was wondering. It looks like a pretty complicated, maybe convoluted client code, for a game that is very simple. This is surprising to me, but it does explain why the performance is so bad. The performance got progressively worse over time. But anyways, they must use shaders for rendering the physics effects of cells overlapping with each other and swallowing each other.

When implementing global collision detection between all objects, we cannot do a naive approach of testing every object against every other object. We need to be using bounding volumes, and we need to be actively categorizing objects into subdivisions of the world.

I think doing some creative writing would yield some better game ideas than doing anything else.

For mapping a texture onto a sphere, the idea is that you can convert a point on the sphere surphace directly to a texture coordinate. You take a 3d point on the sphere surface, convert it to spherical coordinates, then map theta and phi to u and v.

For how we can optimize rendering, I think the biggest flaw in the current setup is that I'm making a shader program for each object and doing a lot of duplicate work for each object. It seems to me like the ideal scenario is that you do as little work as possible each frame, for each object. Meaning that you should only 

Idea: if we used a high resolution skybox image, we could stream in parts of the image separately, meaning we could stream in the faces of the cube map that the camera is facing before we stream in the ones behind the camera.

Observation: we get a different result every time we run the simulation, now that I've added projectile-projectile collision. This was not expected but it makes sense given how much math is being done every frame. That said I don't like just blaming things on floating point error.

basketball: 760 mm circumference, 600 g mass
tennis ball: 6.7 cm diameter, 57 g mass

### Refactor Notes

I need to refactor the code that interacts with the WebGL context because right now we are doing a great deal of unnecessary calls. We are doing too much work every frame, and we are making too many shader programs and textures. For each set of vertex and fragment shader, there should only be one shader program instance in the app which is shared by multiple objects. Likewise, each texture should only be loaded into GPU memory once, and then the same texture object should be shared by multiple objects. Each object to be rendered needs a VBO (vertex buffer object), which is basically just pointers to GPU memory for the object's vertices. Each object should also have a VAO (vertex array object), which is basically an object containing instructions on how to read the VBO, I think.

questions:
should each object have a VBO or should a VBO be shared?
should each object have a VAO or should it be shared?
does a VAO link to a specific shader program?
do attributes need to be reenabled every frame?
  no
  

I think gl.enableVertexAttribArray can be done once when a shader loads.

I think "vbo" can either be one gpu buffer where you pack in vertices, normals, colors using byte offsets, or vbo could be multiple gpu buffers, I don't think it really matters. Well no, this does matter.

I think that the core lines that need to be run every frame for every object is gl.bindBuffer and gl.vertexAttribPointer, and you need to run that for every vbo buffer, or once if vertices, normals, colors are packed into one buffer, actually no I think it's actually important that you specifically have to call gl.vertexAttribPointer once for each attribute. I think those two commands are basically what set the current object's properties (vertices etc.) as the current attributes for the shader program. Now, I think there is basically a global VAO that you are using when you do gl.bindBuffer, gl.vertexAttribPointer for every object every frame. So instead of using the global VAO and having those lines of code run every frame, you can make a VAO with gl.createVertexArray, then do gl.bindVertexArray, then gl.bindBuffer and gl.vertexAttribPointer, then gl.bindVertexArray(null). Note that I am pretty sure you don't necessarily have to do gl.bufferData and gl.enableVertexAttribArray while the VAO is bound. Then every frame instead of doing gl.bindBuffer and gl.vertexAttribPointer, you instead do gl.bindVertexArray. I think the only command that you explicitly need to put within the gl.bindVertexArray sandwich is the gl.vertexAttribPointer calls.

I don't think gl.useProgram is intertwined with the VAO, meaning I think you could call gl.useProgram before or after doing gl.bindVertexArray.

Okay so since our scenes will use the same shaders, the shaders should be independent of the scenes. We could have a shader manager created in main.js, I don't really want to do a singleton manager pattern though for this app. What are some alternative ways we could manage shaders. We need to be able to access them from SceneObject.draw. I am thinking we should inject a list of shader and texture references into a SceneRoot when we make the SceneRoot and then SceneObjects can reach into the SceneRoot to grab their shader and texture. No need for singleton managers, we can have top level lists in main.js and load shaders and textures from an index json file like we do for scenes.

Apparently the correct shader program has to be bound (gl.useProgram) before any uniforms can be set.

gl.enableVertexAttribArray has to be called within the VAO sandwich, otherwise the VAO will remember the attributes as being not enabled, even if you previously enabled them.


I feel like we need to separate all gl calls into a few categories:
- global setup, done once when the page loads
  - this includes loading the shader programs
- shader program setup, done once when the page loads, per set of vertex and fragment shader
  gl.createShader
  gl.shaderSource
  gl.compileShader
  gl.createProgram
  gl.attachShader
  gl.linkProgram
  - get locations of all uniforms and attributes in the program
    gl.getProgramParameter
    gl.getActiveUniform
    gl.getUniformLocation
    gl.getActiveAttrib
    gl.getAttribLocation
    gl.enableVertexAttribArray
- texture setup, done once when the page loads, per texture
  gl.createTexture
  load the the image into an HTMLImageElement
  gl.bindTexture
  gl.texImage2D
  gl.texParameteri
  gl.generateMipmap
- scene setup, done once when a scene loads
- object setup, done once per object when a scene loads
  gl.createBuffer
  gl.bindBuffer
  gl.bufferData
  gl.createVertexArray
  gl.bindVertexArray
  gl.vertexAttribPointer
- once per frame for the whole scene
  - set global uniforms
    - lights
    - camera info inlcuding view matrix and projection matrix
    gl.uniformMatrix4fv, etc.
- once per frame for each object
  - ensure that this object's vertices are "active"
  - ensure that this object's shader program is active
  - ensure this object's texture is active
  - set a uniform using the object's model transform
  gl.bindVertexArray
  gl.bindBuffer for the indices
  gl.useProgram
  gl.bindTexture
  gl.uniformMatrix4fv etc. for object properties like model matrix and color
  gl.drawElements
  

I wonder if somehow I've made the performance worse because I hear my fan spinning louder on the most basic scenes whereas that wasn't happening before the refactor.



### Paddle Ball Notes

ping pong ball: 40 mm diameter, 2.7 g mass
ping pong paddle: around 25 cm x 15 cm x 16 mm

We need some more clear indicators that the game has started. Let's make the buttons' disabled status be useful, and then let's add a message at the top saying the game has started or hasn't started yet. And make sure we're not doing collision detection whent the game hasn't started yet.












