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

How should the camera be controlled if the user's mouse is being used to direct a paddle?
And how should the paddle be controlled?

Well there are a few different options, why don't we list them.

could treat the paddle as a 3rd person character with a camera following it, you would use AWSD for movement and mouse to direct camera.

could make paddle track mouse within the xz plane.

Here's some ideas for full on ping pong, I'm envisioning first person like call of duty where you can see your arm holding a paddle. You would use awsd, space, c, for movement, mouse move could be used for looking around. But then how do you swing the paddle. You could just click the mouse button and then a default swing happens, but I don't like that option, I want there to be accurate swings that take skill. I think the general problem is that swinging a paddle happens in 3D space, but we have to work in 2D space for a mouse. I think the paddle definitely needs to be swung with an accurate pointer, like a mouse, or swipes on a touchscreen, but I do want whatever I do to work cleanly on a trackpad, good io games all work fine on a trackpad, but that's also because they tend to do 2D games. I think it may be best if we design for a precision tracker like mouse, touchscreen, joystick. So anyways, just thinking about a mouse for now, how do we map a 2d mouse swipe into a 3d paddle swing. Well, it is implied that when you swing a paddle, the general motion of the swing is forward, let's say, on the Z axis. I think if we were looking at the velocity vector of the paddle, there will pretty much always be a forward z velocity, meaning the paddle is moving forward, except in cases where the ball is moving very fast such that the player just wants to let the ball bounce off of the paddle, but I think that's rare. So if it's implied that the paddle motion is forward, then could we use the mouse motion to only represent x and y motion, I think so. Let's picture the instance where the ball is coming in on the right side of the player at a moderate speed, I naturally want to stick my right hand out to my right and then rotate my wrist counterclockwise about the y axis to make the paddle move forward and to the left, so there is z and x velo at the point of contact but no y. You can do a similar flick of the wrist motion using a mouse that I would expect to correspond to a particular paddle motion. so basically flicking the mouse right to left might do that flick.

I am picturing:

drag mouse straight down on your desktop = bring paddle straight down on the ball from above, smashing the ball downwards and potentially forwards
drag mouse straight up on your desktop = bring paddle straight up, hitting the ball from below, smashing it upwards and potentially forwards or backwards or left or right depending on the orientation (surface normal) of the paddle at the point of contact
drag mouse right to left on your desktop = bring paddle right to left relative to the player's body, smashing the ball forwards, but potentially in any direction depending on the orientation of the paddle at the point of contact
drag mouse left to right on your desktop = bring paddle left to right relative to the player's body, smashing the ball generally forwards, but potentially in any direction depending on the orientation of the paddle

dragging mouse from top right of your mouse pad diagonally to the bottom left = bringing the paddle down and to the left, smashing the ball mostly down and forwards

Importantly for the above descriptions, paddle motion is generally spherical, meaning that it's path is generally controlled by rotation about different axes of the human body, namely there is a kinematic chain that starts from the hips and includes rotating about the hips, torso, shoulder, elbow, wrist, and fingers. The paddle is just attached to the end of this kinematic chain, so its location in 3D space generally corresponds to the location of the player's wrist in 3D space. It may be more accurate to describe paddle motion in terms of arm motion rather than as an independent entity. So let's think about this, let's forget about the paddle and just say how can we map mouse motion to wrist location. Well we need to start at the root of that kinematic tree, which I think is the hips, but it might also include the legs. But anyways, I think if we have AWSD correspond to linear motion on the xz plane of whole body, relative to the general direction the body is facing, and if we have the general direction the body is facing correspond to where the camera is pointing, and we control the direction the camera is pointing using mouse swipes mapped to spherical deltas of theta and phi, then we need to think about what that means in terms of a player's (right) arm. Let's say there is a neutral arm position where the right arm is extended in front of the torso holding a paddle in front of the chest. I think the behavior we want is that when rotating the camera, this neutral position is maintained, this is like in call of duty, how the gun is always pointing straight forward even if you look straight up at the sky, this is not natural to real life, because in real life you can look up by rotating your neck and not move your arms at all, but we don't have as many degrees of freedom to work with in a game because we need to keep controls simple for players to learn and become fluent with. So what call of duty does is restrict multiple degrees of freedom by combining them into one, or actually two. In real life you can move the "camera" (what your eyes are looking at) using multiple degrees of freedom: you can rotate your eyeballs themselves spherically about two local axes, Y and X; you can rotate your head using your neck muscles spherically about three local axes, X, Y, Z; you can rotate your upper torso, including your rib cage, about three axes using what I think is your obliques, abs, and lower back muscles, although this motion is very restricted; and then mostly using your hips but also with support from the lower back, knees, obliques you can rotate about three axes a much larger degree than rotation about the upper torso. Now, as I was saying, we don't have an intuitive way to independently control all of those degrees of freedom using a mouse and keyboard or touchscreen or joysticks. Each platform has different ways of control that are most intuitive for that platform. The best thing we could do is track the player's hand itself in 3D space, just like a Wii remote or like the controllers I've seen for VR consoles. But I want to make a web game, or a desktop game, not a wii game or a vr game, so the next best thing we have to work with is the mouse. Here is my general idea, I think we can it have it be that moving the mouse around moves the camera like call of duty, and like call of duty the arms rotate with the camera such that they don't move relative to the eyes when the camera moves. That means we are taking a whole bunch of degrees of freedom and combing them into two. Let me add those up, eyeballs yield 2 dof, head yields 3 dof, upper torso yields 3 dof, hips yield 3 dof, that's 11 degrees of freedom we're combining into two degrees of freedom by using a mouse. Okay now that that is accounted for, we need to talk about moving the player's arm. The second part of my idea is that when the user holds down the left mouse button, they now switch from controlling the camera to controlling the arm. So while swiping the paddle, the user would need to hold down the left mouse button. Releasing this button would go back to controlling the camera. We could also work with the right mouse button and have that be a third control mode, but I think that might be too comlicated for users. So my general idea is that holding different buttons while moving the mouse causes the mouse motion to control different degrees of freedom. For example, we could say that holding the left mouse button makes the mouse control the shoulder, whereas holding the right mouse button makes the mouse control the elbow, whereas the middle button controls the wrist. However, that example I don't think is a satisfactory solution because that would not be intuitive to the user. I think it is too much for the user to have to transfer control to a different axis more than one time per swipe of the paddle, however it is very possible that one transfer of control, achieved by holding left click, done during the paddle swipe would be simple for a user to learn. Then comes the problem of how do we accurately control a whole arm using only the two degrees of freedom provided by a mouse. This goes back to what I was saying earlier about can we assume that the general motion of a swipe is forward. I think it might be to our advantage if we made that assumption, however maybe not, let's think this through. So I think ideally what happens is that the physical motion of the user's arm while moving their mouse around on the desktop can correspond pretty closely to what the player's arm is doing in the game. That means we can assume there is a neutral position of where the user's arm is while sitting at their desk, holding their mouse. That's an L shaped position where the right elbow is bent at 90 degrees such that the forearm is straight forward, perpendicular to the screen, and the upper arm goes straight to the right of the user's body, parallel to the screen. So if that is the user's neutral position in real life, then that should be close to the neutral position of the player's arm in the game. Then, let's think about how motion of the hand and mouse should translate to the game. It shouldn't be one to one correspondence because then the player's arm would just be holding a flat paddle out and moving it around the xz plane, that wouldn't be very effective for hitting a ball. No, what we should do instead is map the mouse motions to the "neutral" swiping motions that a ping pong player would do in real life. So let's think that through. In real life the neutral position holds the paddle in an orientation such that the main surface of the paddle is -- wait let me describe this mathematically. So let's say the geometry of a paddle is such that the net/main surface/racket is flat on the xz plane, and the handle points down the -Z axis. Okay with that said, the neutral position for a person to hold such a paddle has the paddle rotated 90 degrees about the Z axis. 





















