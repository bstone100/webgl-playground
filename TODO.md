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
  - [x] we are probably doing many unnecessary matrix operations per frame
    - [ ] we can optimize Mat4.times to do no op if either operand is identity
    - [x] we should be caching the result of getWorldTransform(), at least during one frame
        - [x] the value could get changed within frames, but it should still be cached
  - [x] matrix multiply is taking the most self time, as was to be expected
  - [ ] I notice when I leave gravity spheres running for a while, the fps starts to go down after a while, and then it fluctuates in cycles
    - [ ] I wonder if this is due to garbage collection cycles, since we probably create a bunch of garbage every frame with our extensive usage of classes
- [ ] add a paddle that the user can control and balls can bounce off of
  - [ ] could start with a flat box that the user can move around the xz plane within a boundary using their mouse
  - [ ] we will need there to be a new control mode during game mode where the camera is moved differently and the inputs can do their own thing
- [x] add first person camera mode
  - [x] use AWSD for moving and mouse to aim camera, you walk in the direction of the camera
  - [x] hold shift to run
  - [ ] space to jump
  - [ ] c to crouch
  - [ ] maybe hold c to prone
  - [x] you should only be able to walk on the ground or xz plane
- [ ] start making an arm for the player in first person mode
  - [x] well I made the hand first
- [ ] if we were to ever allow people to share javascript scene declarations, perhaps the javascript could be sandboxed to protect the user's computer from malicious script

## Bugs

- [x] after switching scenes, the home button isn't making the camera animate home
- [ ] need selected object info in the ui to update as objects are moving
- [x] don't allow objects to bounce forever, giving the appearance of vibration
- [ ] there are sometimes instances where the camera goes crazy and we lose visibility of the scene
  - [ ] these happen because of how we are casting a ray to the xz plane, this strategy is flawed
- [x] the camera tweaks out if you are looking straight up or down
  - [x] an idea is that we could place a limit on theta, meaning clamp theta in [1, 179] degrees instead of letting it go to 0 or 180 degrees
- [ ] issue with phong shader, I'm seeing some light on surfaces that should be receiving none
- [ ] bug where if you are holding down a key while in pointer lock mode, then press escape to exit, the keyup event doesn't fire for that key if you release it, unless right after escaping you press some other key, that causes the keyup event to fire for the key that you have been holding down since you were in pointer lock mode
  - [ ] this is a browser bug, I think, but we can easily work around it, also we could try installing the key event listeners to different elements
- [ ] I see a bit of jank when rotating camera in first person mode that I don't see in editor mode
  - [ ] in editor mode we are translating camera around a sphere, in first person we are rotating the camera directly
  - [ ] perhaps using a quaternion would fix this, we could also try more carefully manipulating the rotation matrix

note: I can reproduce the camera bug every time by after the scene loads, put cursor in top half of viewport, zoom out, then press down left mouse button and move cursor, the camera will fly away and you lose the scene.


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

Importantly for the above descriptions, paddle motion is generally spherical, meaning that it's path is generally controlled by rotation about different axes of the human body, namely there is a kinematic chain that starts from the hips and includes rotating about the hips, torso, shoulder, elbow, wrist, and fingers. The paddle is just attached to the end of this kinematic chain, so its location in 3D space generally corresponds to the location of the player's wrist in 3D space. It may be more accurate to describe paddle motion in terms of arm motion rather than as an independent entity. So let's think about this, let's forget about the paddle and just say how can we map mouse motion to wrist location. Well we need to start at the root of that kinematic tree, which I think is the hips, but it might also include the legs. But anyways, I think if we have AWSD correspond to linear motion on the xz plane of whole body, relative to the general direction the body is facing, and if we have the general direction the body is facing correspond to where the camera is pointing, and we control the direction the camera is pointing using mouse swipes mapped to spherical deltas of theta and phi, then we need to think about what that means in terms of a player's (right) arm. Let's say there is a neutral arm position where the right arm is extended in front of the torso holding a paddle in front of the chest. I think the behavior we want is that when rotating the camera, this neutral position is maintained, this is like in call of duty, how the gun is always pointing straight forward even if you look straight up at the sky, this is not natural to real life, because in real life you can look up by rotating your neck and not move your arms at all, but we don't have as many degrees of freedom to work with in a game because we need to keep controls simple for players to learn and become fluent with. So what call of duty does is restrict multiple degrees of freedom by combining them into one, or actually two. In real life you can move the "camera" (what your eyes are looking at) using multiple degrees of freedom: you can rotate your eyeballs themselves spherically about two local axes, Y and X; you can rotate your head using your neck muscles spherically about three local axes, X, Y, Z; you can rotate your upper torso, including your rib cage, about three axes using what I think is your obliques, abs, and lower back muscles, although this motion is very restricted; and then mostly using your hips but also with support from the lower back, knees, obliques you can rotate about three axes a much larger degree than rotation about the upper torso. Now, as I was saying, we don't have an intuitive way to independently control all of those degrees of freedom using a mouse and keyboard or touchscreen or joysticks. Each platform has different ways of control that are most intuitive for that platform. The best thing we could do is track the player's hand itself in 3D space, just like a Wii remote or like the controllers I've seen for VR consoles. But I want to make a web game, or a desktop game, not a wii game or a vr game, so the next best thing we have to work with is the mouse. Here is my general idea, I think we can it have it be that moving the mouse around moves the camera like call of duty, and like call of duty the arms rotate with the camera such that they don't move relative to the eyes when the camera moves. That means we are taking a whole bunch of degrees of freedom and combing them into two. Let me add those up, eyeballs yield 2 dof, head yields 3 dof, upper torso yields 3 dof, hips yield 3 dof, that's 11 degrees of freedom we're combining into two degrees of freedom by using a mouse. Okay now that that is accounted for, we need to talk about moving the player's arm. The second part of my idea is that when the user holds down the left mouse button, they now switch from controlling the camera to controlling the arm. So while swiping the paddle, the user would need to hold down the left mouse button. Releasing this button would go back to controlling the camera. We could also work with the right mouse button and have that be a third control mode, but I think that might be too comlicated for users. So my general idea is that holding different buttons while moving the mouse causes the mouse motion to control different degrees of freedom. For example, we could say that holding the left mouse button makes the mouse control the shoulder, whereas holding the right mouse button makes the mouse control the elbow, whereas the middle button controls the wrist. However, that example I don't think is a satisfactory solution because that would not be intuitive to the user. I think it is too much for the user to have to transfer control to a different axis more than one time per swipe of the paddle, however it is very possible that one transfer of control, achieved by holding left click, done during the paddle swipe would be simple for a user to learn. Then comes the problem of how do we accurately control a whole arm using only the two degrees of freedom provided by a mouse. This goes back to what I was saying earlier about can we assume that the general motion of a swipe is forward. I think it might be to our advantage if we made that assumption, however maybe not, let's think this through. So I think ideally what happens is that the physical motion of the user's arm while moving their mouse around on the desktop can correspond pretty closely to what the player's arm is doing in the game. That means we can assume there is a neutral position of where the user's arm is while sitting at their desk, holding their mouse. That's an L shaped position where the right elbow is bent at 90 degrees such that the forearm is straight forward, perpendicular to the screen, and the upper arm goes straight to the right of the user's body, parallel to the screen. So if that is the user's neutral position in real life, then that should be close to the neutral position of the player's arm in the game. Then, let's think about how motion of the hand and mouse should translate to the game. It shouldn't be one to one correspondence because then the player's arm would just be holding a flat paddle out and moving it around the xz plane, that wouldn't be very effective for hitting a ball. No, what we should do instead is map the mouse motions to the "neutral" swiping motions that a ping pong player would do in real life. So let's think that through. In real life the neutral position holds the paddle in an orientation such that the main surface of the paddle is -- wait let me describe this mathematically. So let's say the geometry of a paddle is such that the net/main surface/racket is flat on the xz plane, and the handle points down the -Z axis. Okay with that said, the neutral position for a person to hold such a paddle has the paddle rotated 90 degrees about its Z axis, pointing forward at the other player, or other side of the table. Alright I'm getting annoyed, maybe it's not possible to really map this behavior because there are too many degrees of freedom we are missing out on.

But let's be creative. It's true that if we just lazily map moving the mouse up and down and left and right to some delta theta and phi that we won't be able to achieve a realistic arm motion. But I think we can get a whole lot more data from the mouse motion than just up down left right. Here's one idea, I think we can get a whole additional degree of freedom if we are able to detect the difference between a mouse being moved by the user's wrist and by the rest of their arm. You are able to rotate a mouse about its Y axis simply by twisting your wrist. But I'm not so sure it would be possible to detect that sort of motion. Here's another angle, if the user's forearm is planted to the desk and they just use their fingers and wrist to move the mouse, there is a fixed circle or probably oval of 2D space in which their mouse can move, we could have motion within that space be treated differently than motion outside of that space. What I'm getting at is that once the user presses the left mouse button down, we can begin detecting how far away from the click point has the mouse moved in total, and at different distances we can switch between different arm joints that we are controlling on the player. For example, a total drag delta within a radius of say 100 pixels could control the in-game player's wrist rotation, then from 100px to 200px, the elbow could be controlled, then from 200px to 300px, the shoulder could be controlled. This might lead to a pretty natural motion if done at a fast speed. But that's just an idea. We are really being limited here by the degrees of freedom. I'm going to suggest that we also make it so that holding the right mouse button gives control over to a different pair of dofs. That's adding two more dofs to our total which is now 6, the first two being mouse motion with no buttons held, the next two with left mouse button held, and the next two with right mouse button held. Wait, we should add up how many dofs are needed to control a human arm, excluding the fingers fortunately because the fingers just need to grip the paddle. Okay so a shoulder can rotate about 3 axes, flapping your arm like a chicken is rotation about the shoulder's Z axis, throwing a punch is rotation about the shoulder Y axis, and throwing a baseball is rotation about the shoulder X axis. Now on to the elbow. An elbow can rotate on 2 axes, let's say the Z axis for a chopping motion, and the X axis for throwing a baseball. Now on to the wrist. A wrist rotates on 3 axes, the X and Y axis get around 180 degrees of rotation, the Z axis gets more like 60 degrees. Okay, let's add these up, 3 shoulder, 2 elbow, 3 wrist, that's 8 degrees of freedom. But a mouse only gives us 2 degrees of rotation to work with at a time, unless we can figure out a way to detect more. But let's assume we can't and we're stuck with a mouse giving us 2 dof. If we were able to reduce the shoulder and wrist to 2 dof, then we could have 3 modes of operation, each one corresponding to control over either the shoulder, elbow, or wrist. But I wonder, does the regular camera mode correspond to the shoulder or to something else. No, it's something else because the arm isn't moving relative to the camera, so that means the shoulder is not moving relative to the torso. So this means we need 3 additional modes of operation on top of the regular first person camera mode. That's okay though, we don't need a third button, the third mode could be invoked by holding both mouse buttons at the same time. I should note at this point that I'm not sure this would be very intuitive to any user, the previous idea of using radii from the click point might be more natural. But anyways, we still have a problem of the shoulder and wrist needing 3 dofs but the mouse only giving 2. As I mentioned before, the wrist moves around 180 degrees about two axes, and moves a much smaller amount, somewhere between 45 and 90 degrees about the third axis. It seems logical that for the wrist controller, we have the first two rotation axes, the larger ones, correspond to the two mouse directions. In fact this mapping will be fairly intuitive, dragging the mouse left and right logically corresponds to rolling the wrist, that's the Y axis according to what I said earlier, but you could call it the Z axis too, the point is its a roll. And then dragging the mouse up and down logically corresponds to pitching the wrist, which is the X axis. So rolling and pitching the wrist correspond naturally to mouse motion, yawing the wrist, not so much. If we could detect the user moving the mouse in an arc motion, rather than a linear motion, then we could make that yaw the wrist, in the wrist control mode. But I suspect that realistically it will be too hard to tell the difference between an arc motion and a linear motion. So is it satisfactory to say that we just control 2 dofs of the wrist? No, we need to come up with something better, I'm not sure that we can get natural motion just controlling 2 dofs.

I had an idea that I want to write down, the idea is that if we are using the left and right mouse button to toggle control between different arm joints, it would be unnatural if the shoulder was the left mouse button, elbow was right mouse button, wrist both buttons. It would be unnatural because the user would have to perfectly release their pointer finger from the left button as they press their middle finger onto the right button. A better idea is that the middle joint takes both fingers, and the shoulder and wrist each get one mouse button. I think what's natural is that the left mouse button controls the shoulder, both mouse buttons together control the elbow, and the right mouse button controls the wrist. This actually aligns with a lot of shooter games where the right mouse button is held to aim down the scope of a gun, so in our scheme the wrist is the equivalent since it's the most precise joint for controlling the location of a paddle.

Okay so back to what I was talking about previously, the wrist we can maybe control with 2 dofs, I'm not sure how realistic it would feel, the elbow only needs 2 dofs, so that is good. Which elbow dof should correspond to each mouse direction? I think moving the mouse up and down should correspond to an X axis elbow rotation, like for throwing a baseball, and moving the mouse left and right should correspond to the elbow Z axis like for chopping, but I'm not certain on this. Now, onto the shoulder. The shoulder is problematic because it has 3 dofs and I think each of them has a pretty large range of motion, but let me approximate what those ranges of motion are. About the Y axis, around 180 degrees; Z axis, closer to 270 degrees; X axis a full 360 degrees, interesting. You know what, I think due to these range of motion limits, we don't truly need 3 degrees of freedom. When I lock my wrist and elbow and just move my shoulder, I feel that it can only move in two directions, up-down and forward-backward, that's rotation about the Z axis and rotation about the Y axis, which together lets the shoulder move in a cone shape, pointing away from the body, but this only applies if the arm is pointing to the right, which means the axis of the cone is like the X axis. If I was to point my arm straight up and then move it in a cone shape, then that is technically rotation about the X and Z axis, with the cone axis being Y. And you could form a cone rotation about any axis on the right side of your body. Hmm, so we do really need 3 axis of rotation for the shoulder. However, let's think about swinging a paddle. Starting with the arm pointed right, to swing a paddle forward using just the shoulder requires rotating about the Y axis. This is the most common type of swing in ping pong. To smash a ball downward using just the shoulder, you would start with the arm pointing straight up, then bring it down by rotating about the X axis. These cases both assume the player's body is facing the other side of the net. If the arm is straight up and you rotate about the shoulder Z axis and you are facing the other side of the net, then there is no way for this swing to result in a successful hit because there is no forward motion of the paddle (linear motion on the z axis) during this rotation. However if the player's body was rotated 90 degrees away from the other side of the table, then such a swing would result in world forward motion. I'm trying to decide if we can eliminate any of the 3 shoulder degrees of freedom. Here's a question, what if the direction the camera is facing is itself one of the shoulder degrees of freedom, or in other words, it is the axis of cone rotation. I think I'm on to something, you may not actually need 3 dofs. 2 dofs is sufficient for pointing a 3d axis in some direction, as we know from the camera. Yes I think what happens is that the shoulder joint itself becomes the origin of rotation for the upper arm. So when the user is holding down left mouse button and we are in shoulder control mode, the upper arm, wherever it's pointing, will be rotated using spherical coordinates coming from the mouse and radius coming from the limb length. This is the correct answer, so the 2 dofs from the mouse is perfectly adequate because we can equate the two linear deltas to two spherical deltas, and two spherical angles is enough to represent 3D rotation. So we can do the shoulder no problem. And then the elbow, we actually could mathemetically rotate it about 3 axes, but it is a range of motion limitation of the human arm that it has 0 degrees range of motion on one of the axes, so we just need that limit in place. What this means spherically, is that if we lock the shoulder and wrist in place such that only the elbow can rotate, the elbow will be able to, whatever, I can figure out the details of this later. I'm actually not even sure an elbow has 2 degrees of freedom, I think actually an elbow can only rotate on 1 axis, yup that's right, an elbow has actually just 1 dof, not 2. But again, that doesn't change anything, it just means that we set joint limits to 0 for two of the axes, and when the user is in elbow control mode, they are basically rotating on one axis, I will figure out later what that means in terms of mouse motion. Then for the wrist, I think we have answered our own question which is how do we deal with needing 3 axes of rotation for the wrist. The answer is that which local wrist axes get rotated is dependent on which way the wrist is pointing already, meaning that we don't need to equate left and right to roll and up and down to pitch. Instead, this behavior should happen automatically if the the wrist is pointing in a certain direction, and again we'll just need to have correct joint angle limits in place to get the correct behavior.

Okay, good talk, now where does that leave us. Let me go back briefly to thinking about what is a good way to switch control between the different joints. We are trying to simulate swinging a paddle in real life, this is a fluid motion that a person doesn't need to think about, however to be a good tennis or table tennis player, you do actually need to think about this and more importantly train a lot. So we need our controls to strike a balance between being intuitive and allowing for a skill gap where players can improve over time. Now, I have come up with two different ways that we could switch control between different arm joints. The first was that control be transferred automatically between joints depending on total mouse distance from the click point. But in which direction is control transferred. Would the inner ring be for the wrist and the outer be for the shoulder, or would the inner be the shoulder and the outer the wrist. I think that this strategy is flawed for a few reasons. Let's say that the inner ring controls the wrist. If you want to control the shoulder, then to reach the outer ring you would be forced to rotate the wrist and the elbow for no reason. Okay so that approach doesn't quite work. But there may be some cousins of that approach which could work. Something else we can detect from mouse motion is velocity and acceleration of the mouse. We will need those values at some point in order to apply force to the ball. Well not exactly, we could use the velocity and acceleration of the paddle itself in 3D space for that. But anyways, I was going to say, what if we used the velociy or acceleration of the mouse to switch control between different arm joints. The general idea would be that slower motion, which is more precise, is for the wrist, and faster motion which is less precise, is for the shoulder. But now that I've written that out, I don't actually think that is correct, in fact I think we may want the opposite of that. What I mean is that in real life we can flick our wrists much faster than we can rotate our shoulders, that's why it's called a flick of the wrist. Why is this the case? I think two reasons, the first being that the limb extending from the wrist joint is much smaller than the limb length extending from the shoulder joint, but the second reason which I think might be more important is that there is much more weight on the shoulder joint than the wrist joint, since the shoulder joint needs to hold up the weight of the whole arm, and the wrist joint just needs to hold up the weight of the hand. When I say the joint needs to hold weight, I'm actually referring to the muscles responsible for rotation about that joint. So anyways, a faster velocity of mouse motion might correspond to wrist motion, and a slower velocity might correspond to shoulder motion, with the elbow being somewhere in between. Hmm, yes we may be getting somewhere now. I don't really think it would be realistic to have a smooth swing motion in which you have to transfer joint control by holding down different buttons. Because consider the case of a normal swing. When you load your swing by pulling the paddle back, that involves multiple transfers of control since you would start by moving your shoulder back, then elbow, then wrist. And then to swing, you would first bring your shoulder forward, then elbow, then wrist last to produce a whipping motion that maximizes force at contact. So a full swing including load involves at least 6 transfers of control, and that's not even accurate because in real life you can move all 3 joints at the same time. That itself is a problem, but I think it's more solvable if we use a velocity strategy than a strategy where the user has to explicitly transfer control by switching buttons. Okay, so it seems like the best idea I've come up with is that we use velocity to decide which joint we're controlling, and the slowest velocity is for the shoulder while the fastest is for the wrist. But what about the fact that in real life we can move multiple joints at once. I think we may want to have it be such that as we ramp up velocity, we apply some of the control to the joints lower in the chain. I'm not certain of the details of this, but the general idea is that as the mouse accelerates, we distribute a portion of control to all three joints. But I don't know about this. I'm also not sure in general that this strategy is going to feel good to the player. It will probably not feel natural. I think the best solution would probably tie the mouse motion pretty closely to the wrist location, but I don't know, we can't magically know if the user is trying to move the wrist or the shoulder based on just mouse motion.

Here's an alternative idea, since the mouse moves in 2D, we could map the mouse location to a location on the front plane of the viewing frustum, and then use inverse kinematics to try to position the wrist under the cursor. This is a good strategy, but the problem is that it's a 2D plane, so we wouldn't have a way to move the wrist forward and backwards, relative to the player. Well what if instead of mapping the cursor to a 2D plane, we mapped it to the surface of a sphere surrounding the player. This would be better than a 2D plane, but it has the same problem which is that there is no way to move the paddle closer to or further from the player, I don't know how we could control the radius of this sphere naturally with a mouse. Hmm, we keep getting stuck on the blatant problem of the mouse moving in 2D but us needing 3D motion. If we used a fixed radius sphere, then the user would still be able to control the position of the paddle with AWSD.

Here is an idea building off the previous idea, what if instead of a sphere, we used a different shape, something corresponding more closely to the paths that a paddle would realistically take through the air during various swings. I don't know. Another idea, there could be a fixed set of swing options that you select, but I don't like that idea very much, I seem to really want to use the mouse.

I think at this point we have laid out a lot of ideas, some better than others, and it may be best to now start implementing some of them and see what feels the best. We can iteratively make an arm, joint by joint. Before we do that, we need a first person control mode, where you can move with AWSD, look around with the mouse, and you need to walk on the ground, also jumping, crouching, and proning could be added later. We should probably represent the player in 3D space with a skeleton, and walking around would ideally have the skeleton walk too. But the full skeleton is not necessary at this point, we can just keep the camera at a constant height so that we walk on the xz plane or the ground. Then we'll add an arm, then we can start working on control for the arm. Then we put a paddle in the hand, then we hit a ball with the paddle. 

Note: some shooter games like I think rainbow 6 siege have a lean mechanic where you can roll the camera about the Z axis a small amount when aimed down the scope of a gun, or to peak around a door or wall, I think. I think this is usually done with a fixed amount of roll that you can activate by holding some button.

### Kinematic Tree Notes

I think it would be best if we kept ik trees separate from their geometry, so the question is how do you link geometry to an ik tree. Another question is how do we import an ik tree multiple times into a scene, for example if we have a joint tree json description of a hand and we want to import two hands into a scene. I think ideally we are able link against other scenes by referring to their file name. You should be able to make a scene out of multiple other scenes, and you should be able to make a scene using multiple ik trees, and also multiple objects. I'm not sure we should have a separate format for objects, probably we should, or at least if we are describing an object that can be imported into another scene, we should probably have the root of that file declare a SceneNode rather than a SceneRoot, so we should put those in their own folder. So there would be folders with scenes (SceneRoot), objects (SceneNode), and ik trees (JointTreeRoot).

But let's not get too far ahead, what I want right now is to see hand.json visualized with lines in between the joints, for that we need to use the Line class, and for each line, we need to provide two vertices to the constructor, the first vertex will be at (0, 0, 0) in parent space, the parent being a Joint or JointTreeRoot, and the second vertex being at the location of each child joint, these Joints being the children of a Joint or JointTreeRoot. This can be done automatically given any joint tree. This geometry could be ephemeral or it could be saved to the scene, it doesn't matter all that much right now. I think we should call this a skeleton, and what I'm wondering is how we should attach a skeleton to a joint tree, because it needs to be attached in the sense that the Lines we create need to become parented by the Joints and JointTreeRoots. A Skeleton class could take a JointTreeRoot reference in its constructor and then use that tree to build the lines. Then the Skeleton class can just keep a private array of Line objects, although the lines won't necessarily even need to be referred to in the future. Okay I'm going to do this now.

A Skeleton is a SceneNode, so that raises the question where is this node placed in the scene graph relative to the JointTreeRoot that we want it to bind to. Skeleton is made up of Lines, the Lines will not move on their own, they will be moved by being parented by a Joint that rotates. So the Lines will not be parented by the Skeleton, they will be parented by Joints and JointTreeRoots, that means that the Skeleton node could be wherever, however no, it should be wherever its declared in the scene. I think what's logical is that we make the JointTreeRoot a sibling node to the Skeleton, I will try that. Maybe it would be better if we declared the ik tree in a scene and then set a flag on it if we want a skeleton rendered, and then the JointTreeRoot will make a Skeleton in its constructor and keep track of it, I think this is a cleaner idea. I still want to be able to write the ik tree in its own file and refer to it in a scene file so that I could import the same ik tree multiple times. If the JointTreeRoot makes the Skeleton then it would make sense for the Skeleton to be a child of the JointTreeRoot, although the lowest level Lines would need to be children of the JointTreeRoot which would make them siblings of the Skeleton, which seems strange. It's safer to make JointTreeRoot the parent of the Skeleton because the parent of the JointTreeRoot may not be known when its constructor runs.

Alright my hand turned out nice, time to move on to the arm. The arm should be much easier than the hand to declare. After we've finished the arm we should start composing objects made out of multiple ik trees, aka we should put the hand onto the arm. Then I think we should make a stick figure. At that point we will need to update first person mode to render the player

 An arm as I've already discussed has only 3 joints, the shoulder, elbow, and wrist, shoulder can rotate on 2 axes, elbow 1 axis, wrist 3 axes, the hierarchy is straightforward, we should use the T pose.
 
shoulder can yaw and pitch, not roll, yaw max around 100 degrees, min around -45, pitch max 135, pitch min -90
elbow can only yaw, yaw max nearly 180, say 160, min 0
wrist can do all three, yaw max 15, yaw min -30, pitch max 80, pitch min -80, roll max 180, roll min -90

okay I got an arm declared

now time to attach a hand to an arm

debugging notes:
I see multiple bugs in the helper.js functions
1. we are modifying the json root object in objectToClassInstance so we cannot cache that object, we should cache the json string instead
2. scenes are getting cached too, that's expected but against we need to cache the json string not the object
3. if we declare an object with both fromFile and children, there is a race condition where the fromFile and children prop compete for which is processed first, the prop processed first fills up the object's children array, and then the prop processed second overwrites the children array.

for the last bug, what is the correct behavior? what I was trying to make happen is that I wanted to stick the hand onto the end of the arm, but what I declared in arm-plus-hand.json doesn't do that at all, it is trying to make the hand a child of the base of the arm. we want the base of the hand to be a child of the wrist joint of the arm. I'm not sure what the best way to facilitate that is. it's not straightforward to declare because let's say instead of sticking a hand onto the wrist of an arm, we were trying to stick an arm onto one of the fingers of the hand. in that case, we would have to specifiy which of the fingers we want to stick the finger onto, the arm would also have to correctly be placed onto the finger tip joint, and we may or may not need to handle the finger tip length, meaning decide if the arm would get put right onto the joint or if it should be put onto the finger tip, probably the tip. I don't think there is a good way to do this with json, instead maybe we should make this scene with javascript, so we'll make the arm and hand separately and then directly insert the hand into the scene graph where we want it to be, yes this is the solution. but good thing we tried this because we caught those bugs.

okay both of those are fixed, let's make a stick figure now, we're going to end up with a stick figure with two right arms, but whatever. to make the right arm a left arm, we will need to go through and flip the joint angle limits, for the hand we will need to flip it and then invert the joint angles as well. after we make a stick figure, then we need to attach the stick figure to the camera, or the camera to the stick figure, so that in first person the user can see their own body if their hands are outstretched or they look down.

It could be funny to build a really uncanny person out of primitive shapes.


### Performance Notes

I observe a huge drop off in performance the more objects are in a scene, and I think it's related to the number of objects, not the number of vertices, meaning I think we are probably doing too much CPU work per object every frame, this was fairly expected.

Rendering stick figure with just lines: around 46 lines, around 144 fps
stick figure with lines + spheres for each joint: 46 lines + 44 spheres, around 110 fps
stick figure with lines + spheres for each joint + axes for each joint: 46 lines + 44 spheres + 44 axes (3 * 44 cylinders + 3 * 44 cones), around 28 fps

And I tried reducing the resolution of the axis cones and cylinders from 25 to 4 to reduce vertices and this had no effect on the fps, so I'm quite sure it's due to us doing excessive work per object per frame, and specifically, I know that we are doing at least like 6 matrix multiplications per object per frame just to build the world matrix for each object to pass to the shader as a uniform. I've read that in webgl every drawElements call is expensive and objects of the same type should be batched in the same call, or something like that, I will look into this. Also, I need to start optimizing to reduce unnecessary matrix multiplies per frame, we should have flags that indicate if a matrix has changed since the last frame.

I profiled and yes time is dominated by Mat4.times, so this is most clearly where we need to optimize. 95% of total time spent in SceneObject.draw, 93% of total time in SceneNode.getWorldTransform (called from SceneObject.draw), 90% of total time in Mat4.times (called from SceneNode.getWorldTransform).

I updated SceneNode.getLocalTransform to build a matrix in place instead of multiplying t * r * s. This brought fps from average 28 to average 78. Brought SceneObject.draw total time to 91%, SceneNode.getWorldTransform to 86%, Mat4.times to 77%.

I updated both SceneNode.getLocalTransform and SceneNode.getWorldTransform to cache their previous result and to be immutable, this was a massive improvement. Brought fps back up to steady 144. SceneObject.draw total time to 46%, SceneNode.getWorldTransform to 27%, Mat4.times not showing up in total time list, so I guess it's 0% over the whole time period since the Mat4.times calls would have only occurred in the first frame, when the cache was invalid.

### Stick Figure Notes

I'm going to now resume working on the stick figure. We should try rotating its joints.

I am observing that animation timing seems to be incorrect, I am seeing some animations happen too fast. For random-tori.js I observe the total animation taking 35 s when it should be 40 ms, for stick figure if I set duration to 1000 ms it looks correct, but if I set it to 10000 ms, it only takes about 2 s to complete, if I set it to 100000 ms, it takes around 3 s to complete, completely wrong.

My suspicion is that delta time is being incremented more frequently than it should be, maybe in a non linear fashion, this would be caused by SceneRoot.updateSubtreeTransform being called more than once per frame. It's possible that in stick-figure.js when we import arm-plus-hand.js, its SceneRoot isn't properly being deleted, so we might have an extra SceneRoot in there somewhere. This is my top lead, let's investigate.

I see correct values for time elapsed in SceneNode.animateForward, timeElapsedMs, durationMs, tIteration all look correct. Okay I see the problem, the problem is how we are filling in the transform for missing keyframes and keyframes with missing properties. Right now this is the code:

const {
translationMatrix: T1 = this.#currentTranslationMatrix,
rotationMatrix: R1 = this.#currentRotationMatrix,
scaleMatrix: S1 = this.#currentScaleMatrix
} = kf1;

const {
    translationMatrix: T2 = this.#currentTranslationMatrix,
    rotationMatrix: R2 = this.#currentRotationMatrix,
    scaleMatrix: S2 = this.#currentScaleMatrix
} = kf2;

this is totally wrong because as you slerp toward the next keyframe, the current transform changes, so then in the next frame the default properties for the same keyframe are different from what they were in the previous frame, for the same keyframe. If a keyframe's values are unstable from frame to frame then you cannot interpolate at all, a keyframe's values must be static to do interpolation. I think multiple fixes are needed, first we have to remove the current transform as the default values, we could replace it with the node's initial transform, although that's not ideal. What's ideal is that the default should be filled with the values snapshotted from when the animation was first set on the object, or when the animation first started to play. We can handle this automatically in doSingleAnimation. For the SceneNode.animation property, if its set in the SceneNode constructor, then the snapshot is the initial transform, if we want to set SceneNode.animation later, then it should be done through a function that can take a snapshot. But wait, are we assuming that SceneNode.animation can only be set before the game starts. Yes we are, and that is the correct assumption. So really this problem isn't that complicated, for SceneNode.animation use the initial values as snapshot, for single shot animation, take a snapshot before starting and use that as default.  

Okay that was an easy fix.

I'm not certain about whether we should build joints with their Z axis aligned with the bone or try to align them with world Z. I am pretty sure the right thing to do is to align Z with whatever logically it means for that joint to "roll". That means for a joint that is between bones, the Z axis probably should be aligned with the bone, and that would include the spine, so the hip and upper torso joints should I guess be aligned with the spine such that the joint Z axis points up, or should it point down, I don't know. And if Z is aligned with the bone, where should Y and X be relatively. Hmm.. maybe it doesn't really matter. I don't know, it seems fairly logical for arms and hands in a T pose that roll is Z and bone aligned and then Y points up. For the spine joints however I tend to want Y to be pointing up and have Z be pointing forward, it is confusing otherwise, and this is simply because the spine is vertical in a T pose. The legs I tend to want to make them vertical in the T pose and make the Y axis of the joints point up and have Z point forward. This all doesn't matter that much, but it will probably prove smart to be consistent, and consistent is probably aligning Z with bones. I'm going to just do what I want right now which is to make the leg and spine joints Y aligned, and then I will revisit this if it turns out problematic.

We still need to make feet, but I want to take a pause from working on the skeleton and start wrapping the skeleton with some meshes. I especially want to add a head (sphere), and I'm thinking we use cylinders to start wrapping the skeleton. I am thinking it might be an interesting path to take if we want to compose better shaped meshes using just primitive meshes, what I mean is that I want to merge primitives together to form a mesh, so I could declare some spheres, place them next to each other, then call a function to merge the meshes together into one mesh, but actually that isn't what I want, what I want is to blend the intersections into a smooth shape, that is the key of what I want. So in other words I want to down a sphere, then put a sphere half inside of the first one, then call a function and have this turn into a mesh that looks like a blob where two spheres are being like combined into one, I think in real life this is like two droplets of water merging into one. I'd like to be able to do this for any meshes, merge them into one mesh with the intersections blended. That is something that needs to be done once, not in real time. That being said, in addition I want to be able to do this effect in real time, this is what agario does, I want spheres and shapes to be able to melt into each other in real time, this needs to be done in a shader of course, I don't know how, I'll come back to this later. I think this is what metaballs do, such a ridiculous name.

### More Performance Notes

I've got a scene running with 8 stick figures all perpetually animating their elbow joint back and forth, and we're averaging around 55 fps. I'm going to do some profiling to see what's taking the most time. I'm not surprised that this is where fps starts to drop off because the elbow joint transforming every frame will cascade down to all geometry in the hand, so every node in subtree of the elbow joint will need to recalculate its world transform every frame, I'm not sure if there is any getting around this fact, but let's think, and let's profile. Also, even without the animations running this scene is averaging 85 fps.

With no animation running, before the game is started:
self time:
SceneNode.getWorldTransform 29%
SceneObject.draw 17.4%
gl.uniformMatrix4fv 11.7%
SceneNode.resetFrameFlags 7.8%
SceneNode.getSubtreeObjectsOfType 7.7%
gl.drawElements 7%
gl.uniform4fv 3.6%
gl.bindVertexArray 3.4%

I don't quite understand why getWorldTransform is taking so much self time without any animation happening, I thought the transforms should be stable and this function would return quickly. But I think it's the recursion aspect of that function that causes it to occupy so much time, specifically when it calls this.parent.getWorldTransform, which would in turn call this.parent.getWorldTransform on its parent, and so on, down to the root of the tree. In the current implementation this is necessary because we're comparing by reference, so we need the result of this.parent.getWorldTransform, which needs to do a comparison to its parent's matrix, etc down the tree. So perhaps we could improve this function by making it not have to recurse all the way down the tree every time, like if we used an additional boolean flag like how we do for invalidating the getLocalTransform cache.

I did an incomplete update to caching where I eliminated any recursive getWorldTransform call after it first changed, this prevents animation from running, but I wanted to see the profiling results, and what happens is that it does greatly reduce self time of SceneObject.draw and SceneNode.getWorldTransform, so we can see more clearly what takes the most time. So I should say first off something I'm noticing is that recursive functions that traverse the whole tree every frame are big time takers, this is not a surprise, I think the general strategy for avoiding having to recurse the whole scene graph is to notify nodes right when some info changes, in other words, whenever some info changes, everyone who needs that info should be notified immediately. If you don't notify them, they will need to fetch this info by traversing the graph every time they want to read the info. But then beyond the issue of recursive functions, after reducing getWorldTransform, the number one function for self time is gl.uniformMatrix4fv at 25% then gl.drawElements at 18%, then gl.uniform4fv at 11%. Before I forget, something to note is that we can and should use multithreading to improve performance, we can use web workers to divide up expensive work across multiple threads. Back to what I was talking about, it's not unexpected that the gl functions take up a lot of time. I've read things saying that you want to reduce drawElements calls as much as possible, and maybe batch them somehow for objects of the same type, whatever that means. As for passing in matrix uniforms to shaders, I don't really know, not sure how you can reduce that. Let me complete what I was trying to implement.

Okay I finished this update and yes there is a performance improvement, the change I made was to make the matrix caching code more efficient so there is no longer any recursive call in the case where the transform didn't change. Now averaging 70 fps for the people scene duration animation, that's 8 elbows animating at once. Averaging around 95 fps before the game is started. I think we can do better than this, but it's a good imrovement. Probably the next rounds of optimization should target possibly batching webgl calls, multithreading, or further reducing recursion.

I see some folks online talking about "instanced drawing" where it seems like instead of uniforms you pack the uniforms into an attribute buffer, or something like that, so you can draw all objects of one type with one draw call.

There is a lot of good info in Google I/O 2011: WebGL Techniques and Performance. For example, he is suggesting for objects using the same shader program, run them back to back to skip extra gl.useProgram calls. And he says to share attributes for the same object type, that means use the same vertices for all spheres, that means we would need to change our current code that makes sphere vertices depend on the sphere radius, this could of course be replaced by scaling the sphere. The same applies for cones and cylinders, we could replace custom vertices with just scaling, cube too. Torus I think you have to make special vertices, you can't replace with just scaling. Line, needs custom vertices. And he says try to share uniforms which we're already doing, sort of.

But anyways I will get back to performance when I hit more slowdowns, for now I'm going to go back to the stick figure and turn it into a real man.

I wonder if there would be any performance benefit to doing the full getWorldTransform chain in the vertex shader rather than on the CPU. The downside would be it getting calculated unneedingly for every vertex, but if it is significantly faster to run on the GPU than maybe it is worth doing, maybe also we should investigate compute shaders, and seeing if we can make some sort of pipeline where we pass in a chain of matrices, multiply them, and then get out some object's world transform. I'm only wondering about this direction because I'm getting some deep hierarchies with having hands.


### Mesh for stick figure notes

I'm going to start wrapping the skeleton in a mesh. I am thinking this should be done in a separate scene that imports stick-figure.js, then finds the nodes it needs and inserts primitives into the scene graph wherever it wants, let's try that approach.

It would be useful to have a primitive shape that is a cone with the top sliced off.

Alright I'm getting creeped out looking at this guy, maybe I'll make a horror game. I want to move onto something else. I'm part way through putting mesh onto the hand. The reason I have been making a person is because in first person mode I want us to be embodied so that we can look forward and see our hands, and so we can see the other players. But mainly I want advanced control over the arms when in first person mode, I am interested in what a control mode would feel like where you can move the arms and hands separately from the camera. In call of duty and fps games, almost always you are only able to move the camera to aim the gun, I want to make a first person sports game where the hands and arms are real physics objects, meaning that how they are positioned and oriented is critical for how they impact the projectile. So the user will need precise control over the hand, separate from control over where the camera is pointing. 

I think the next step we should do is to make a scene where we import the meshed skeleton and then then insert the camera into the scene graph at the right spot, and then we will need to write some code to connect the mouse and keyboard to the correct objects, meaning that the mouse pitching should rotate the neck joint up and down, the mouse yawing should rotate the parent node of the legs, or the whole body, same idea, and then AWSD will translate the whole body. The main difference from what you usually might do is that we're going to pitch the head without moving the arms. And then to switch control from the camera to the arms (or right arm), the user will hold down left mouse button. So when left mouse button is being held down, moving the mouse will move the right arm (tbd the details of this), and when it's not being held down moving the mouse will move the head and body. When controlling the arm, this is a tough problem because we can only pitch and yaw the mouse, whereas an arm has three joints, two of which rotate on three axes.

When we have connected AWSD to moving a body, I want to also animate the body to give the impression of the legs walking.

### Arm control mode

It's important that we start implementing the arm control mode sooner rather than later because it is part of the game loop, and I'm still unsure about what the best way to implement this is, so we need to start experimenting and see what feels the best. Let's start by just connecting the shoulder to the mouse.

I have an idea about how to make shoulder rotation more natural. A typical paddle swing motion involves rolling the shoulder about its Z axis, however this roll is mostly implicit/subconscious, in other words, when holding a paddle in your right hand, out to the right side of your body, there is a neutral/natural position, and in this position your shoulder is rolled almost its full amount, say +45 degrees, and then when you are holding the paddle out in front of you there is another neutral/natural position in which shoulder roll is approximately at its minimum, around 0 degrees. All this to say that I think we could map the mouse to just pitch and yaw, and then we will automatically roll the shoulder based on the spherical position of the shoulder, meaning that I think we are going to want to link shoulder roll to shoulder yaw. So shoulder yaw 90 will map to shoulder roll 0, and shoulder yaw 0 will map to shoulder roll 45 or whatever the max is. I think this starts to become a more accurate representation about how the shoulder works in real life, because we don't consciously control our shoulders' joint angles. We learn motions as a whole, organically, not robotically. In real life you might say how we learn a sports arm/hand motion is more similar to setting some targets/waypoints for the hand, with both position and orientation, and then performing inverse kinematics to calculate how the arm needs to be positioned to put the hand at the target, and then the motion animates the hand through the targets, and the body learns through practice the most optimal path throught the targets. The way the body works in real life is too complicated and evolved to be simulated properly in a game without cheating and using motion capture. Not that I have anything against motion capture, it's just that there are only so many motions you can capture. One example is with picking up in-game objects. With motion capture you would need to record someone picking up each one of those objects. I want to be able to pick up any object, also it's cheating to just read the properties of the object. If I were to start implementing the ability to pick up objects, I would use a more advanced approach that can generalize to all objects in the future. But I'll get to all that later.

I had an idea which is that we could capture the path taken by the mouse and map it to a 3d bezier path of targets, then inerpolate the wrist through the target, however this doesn't solve the 3d problem.

Let's go ahead and implement the first stage which is shoulder rotation. When the player holds down left click, control is switched from the camera to the shoulder joint. Shoulder pitch and yaw are controlled directly, while roll is mapped to yaw.

My first impression of this arm control mode is that there is a learning curve to become fluent in it, but it has real potential, specifically for sports games and sword games, that's what comes to mind right now. Typically sports and sword games for console and pc only let you aim the camera, and then a canned animation plays for the hands, or there is a set of animations. Games like this use camera aim and then they throw in a timing mechanic, so that there can be a skill gap. And then they have to juice things up like crazy to make it fun, at least in my opinion, and I'm talking only about 3D games here. Anyways, what makes wii sports so much more fun than any sports game on pc is the motion controls, mainly the gyro and the IR bar. I think the general idea there is that the more your body movement is connected to the game, the deeper the immersion, and the less you need to juice the game up. The dead opposite of wii sports is a slot machine, you just press a ridiculous button over and over again, and then they shower you with juice on the screen. Anyways, I think this is a good idea, and my top game ideas right now are boxing, sword fighting, and table tennis because I think they would all take good advantage of this mechanic. What these all have in common is that in real life they need precise control over the player's hands, they all work in wii sports because of the motion controls. Also, these games are all multiplayer, and I want to make an online multiplayer game, and this mechanic fits in well for multiplayer because it could be considered a bit cumbersome, but this makes a nice skill gap, which I think you could master and become much better than noobs, not certain about that though. I do wish there was a way to not have to switch control modes, it is just plain awkward losing control of the camera when you want to move your arm, but I don't think there is any other way, you only get one precicion device on pc, the mouse.

One thing I notice is that since you can control your arms, it feels unnatural for them to always move with you when you rotate the camera. I have an idea that might look pretty cool, in real life when you swing a paddle your eyes are certainly not still. You are tracking the ball, and at the point of contact you are looking at both the ball and paddle, or bat, or whatever. I think we need to up the realism here with regard to the camera and how it connects to the body, I am feeling already that the more realistic the camera is, the better this will feel. That means looking around without holdingh the mouse down should not move the arms, within a particular fov range. I wrote about this in my notes above somewhere, or maybe in arm.js. The point is that in real life our "camera" is the function of multiple axes of rotation, 2 axes for eyeballs, 3 axes for neck, 3 axes for upper torso, 3 axes for lower torso. When we are trying to look at a target within a narrow fov cone in front of us, say 30 degrees, we just pitch and yaw our eyeballs, this isn't a limit of our eyeballs, our eyeballs can rotate much further than that, it is a limit of what is a comfortable amount for our eyeballs to rotate without eyeball rotation muscles becoming strained, there are in fact muscles in the face which contract in order to rotate the eyeballs, and they get tired like any other muscle when fully contracted for too long. A 30 degree cone by the way means 15 degrees to either side of the starting angle. Then I would say from around the 30 degree cone to maybe between 90 and 180 degree cone is the region where you would rotate your head plus your eyes. This depends on so many factors in real life, and it's subconscious. In game the point is that we need to make the controls feel really intuitive, and there is only one way to do that, we need to experiment and test repeatedly different methods of control and find the optimal solution, I'm learning a lot already about what feels right and what direction to take this, and I've only just started. So what I'm thinking is that first of all it feels wrong for the arms to move with the camera given that we can control the arms independently. I think the first step to fixing this is for us to make the neck joint the scene root's yaw node. That will result in the head being able to fully rotate on its y axis which we don't want, so we will need to start enforcing joint angles now. Then, once we hit that wall of not being able to look behind us, we will be forced to implement a more complex and realistic rotation system where you need to then start rotating your torso. As for what happens in arm control mode, it feels pretty good as long as the hand is visible. When the hand and most of the arm gets out of view, I feel lost, I don't know where my arm is, it feels like it could be anywhere. And if your arm is out of view and then you release control from the arm and go back to camera mode, then you feel super lost because no matter where you look the arm never shows up, that's because right now the arm is yawing with the camera, so once it's out of view it will keep being out of view until you go back to arm control and bring it back into view. So the first part of my recommendation which I already wrote is that we should disconnect arm yaw from camera yaw. The second part has to do with what the camera does while in arm control mode. As I said it feels fine to move the arm around as long as it is within the viewport, it feels wrong once it gets out of the viewport. I think one solution might be that when moving the arm, we just enforce that the hand be within view, meaning that when the hand is moving within the viewport we don't move the camera, and when it gets to an edge of the viewport and keeps going, we move the camera automatically such that the hand stays in view. I think this might be a good option because it isn't a very aggressive policy, it just prevents the issue of the hand going out of view and the player losing track of it, and when the player switches back control to the camera, it will resume in a natural spot. One issue I foresee is what happens when control of the arm is released while it is in an awkward position, awkward meaning any of the joint angles are too close to their limit, meaning in real life that part of the body is twisted to an uncomfortable degree. I think one solution to this problem is that after control is released from the arm back to the camera, there could be a timer that waits a few seconds, and then when it fires, the arm starts to slowly animate back to its neutral position, that animation being interruptible if the user takes back control of it.


Idea: in call of duty in first person the arms idly bob up and down with breathing, this makes it feel more real.

Okay first things first, let's disconnect yaw from the body and attach it to the head. That feels like an improvement. Let's enforce joint limits on the neck joint now. Alright next step is to prevent the hand from getting out of the viewport. This experimental, I'm not sure how it will feel. If this doesn't feel good, another thing we could try is to make the camera move simultaneously to the hand, meaning we apply the input angle deltas to both the neck joint and the shoulder joint, that may work nicely, I don't know. Maybe I should try that first since it's simpler than keeping the hand visible. Another thing we could try is making the camera track the hand, so when you're controlling the hand, make the neck be rotated such that the hand is in the middle of the viewport. I think that might not feel great because it might make it harder to track other things in the scene, like the ball. Let's try the second option first then do the first option if the second option doesn't feel great. The second option feels surprisingly good, it feels pretty intuitive that the camera keeps moving when you start swinging your hand, I think maybe because in real life we don't just look straight ahead when serving a ball for example, however since this is a game on a screen, even if the camera didn't move, you could still track the ball and paddle just by looking at them, and they might be easier to track if the camera isn't moving. As decent as this is, I think the first option might still be better, it just feels a bit lazy to tie the camera and arm movement together, and we need to also consider that we still have to implement more advanced arm movement, all we have done so far is the shoulder, and I'm not satisfied with that. We need to figure out how to engage both the elbow and the wrist. Let me go ahead right now and also enforce joint limits on the shoulder. Alright I've enforced shoulder joint limits. I think this feels decent. I noticed when rotating the shoulder to bring the arm across my chest that it felt too limiting, but then I realized it's at that point where the elbow would begin to engage to allow the right arm to further cross the chest. So one idea is that in addition to mapping shoulder roll to shoulder yaw, we could map elbow yaw to shoulder yaw. If we did that then that will limit how far out we can reach to our right, however maybe we could make the mapping more intelligent and have it be that once you hit the shoulder yaw min joint limit, the elbow starts to engage instead, flattening its yaw towards 0. This is starting to make some sense, and it aligns with what I think we are going to need to do for the camera, which is to say that all of the joints will end up connected to each other such that certain joints engage as a function of other joints.

Idea: the wrist controls are very important to table tennis, and we're not going to be able to do everything with just the mouse. I think we could pick two keys on the keyboard like Q and E to engage roll or maybe yaw on the wrist. For pitch of the wrist, I don't know, I'm thinking this might be mapped to yaw of the shoulder. Should investigate how flight simulators handle roll. This would be a skilled maneuver to produce spin on the ball in table tennis.

Anyways I want to now update the camera to always attempt to keep the right hand in view. I've got this working now, and it is a good effect, I'm glad I did it, I do think it is a better effect than having the camera and arm track together. I split the code into multiple cases and I've only done the first case, let me commit this code then I'll do the other cases.

It's good that the shoulder works now, but we're just getting started, we've still got to handle the elbow and the wrist and the camera, and I've been observing and realizing that they are all quite tied together, this makes sense because in real life they're all tied together, your body moves as a whole, subconsciously, and that is precisely how I want the controls to feel in this game engine, as much as possible given the constraint of the input devices. That's my main design constraint, I'm making a web game, and optimizing it for keyboard and mouse, especially mouse, why, because I feel like it. Anyways, what should be the next step. I could do the elbow now, and map it to shoulder yaw, yes this would be a good exercise because I think the behavior of the elbow joint is deeply connected to the shoulder joint when swinging a paddle, and in general.

I have some ideas for how the elbow should work. It seems like in ping pong, the elbow joint mostly stays in a neutral position of around 60 degrees, except for when you are reaching for things. When you are trying to backhand the ball, meaning you are reaching your right arm across your chest to hit a ball on your left side, this motion actually mostly involves the hips. Let's not look at backhand yet, when you hit the ball forehand, you use a motion that I think at its core is whipping motion, just like throwing a ball. Whipping motions I think are mostly about rapidly jerking the elbow backwards and then forwards, to create a rubber band or spring effect where the farther forward the elbow is and the further backward the wrist is, the greater that distance is stretched, the more the wrist will fly forward with a high torque and impact the projectile with a greater force. And this motion involves the whole body, the more force you want at contact, the more you have to use your whole body. But table tennis is not a game where you try to hit the ball with as much force as possible.

This part is giving me a headache, let's do something else instead. Let's work on the camera and how it impacts the body. So what we need is that when yawing the camera, the neck joint yaws until it reaches a certain point, then the torso hip joint takes over and starts yawing instead, this is what we can start with, eventually the eyeballs and upper torso should be involved too. Okay, at what point should the torso take over from the head. Why don't we start with 30 degrees in either direction. So assuming the neck joints start with a yaw of 0, then there is a range from local -30 to +30 yaw rotation where the neck joint will just rotate itself. We need to be checking its local yaw every mousemove event, then if we detect that we're trying to yaw past that limit, instead of yawing the neck joint, we apply the same deltas to the hip joint, yawing it instead in the same direction. This should give a neat effect if done properly, because you could be yawing the hip right, and then if you start yawing to the left, it will rotate the neck, so this is how you would recenter with your hands. Then once we have this working, we consider setting up a comfort timer where if the body is twisted, it will try to untwist itself to align the body with where the camera is looking. That will be a cool effect, to do that let's think, I think we would just need to take the lowest joint/node on the body, the legs, calculate how much to rotate it to align it with the world camera direction, and then the joints higher than that one will all animate to 0, so at the end of the animation, only the base node has a rotation.

We need to make sure that any camera orientation changes we do when moving the arm go through the same checks as above so that the correct body joints are moved. We can do yaw first, and then do pitch afterward, it is the same concept.

Idea: we could hold right click to control right arm and left click to control left arm, applicable in boxing and other two handed games. Holding some additional button could transfer control to legs such that for example key F + left mouse button is for moving the left leg (kicking), and F + right mouse button is for moving the right leg (kicking), this is applicable to like kickboxing, and I'm not sure what else. In most games the legs will automatically run and walk when you hold AWSD.

Okay next step let's enforce preferred joint limits on the torso joint, when these limits are hit we will rotate the base of the body, either the node containing both legs, or the root body node. I think the preferred limits for the torso joint yaw are similar to the neck, perhaps 30 degrees either way. I think the overall effect this will have is to say that the way a human body rotates is to twist from top to bottom, meaning if I'm facing forward and I want to turn 90 degrees to face my right, I will subconsciously rotate my eyeballs first, then my neck, then my torso, then my feet last, however there is a hidden detail which is that at each step, the previous joint actually is locking its world orientation in place once that joint is aligned with the target, and this also means that we are untwisting the body, so from a third party's perspective, when a body wants to look at a target, they twist their body so that the highest joint in the tree, the eyes, align with the target first, the reason being that the higher a joint is in the tree, the less energy it takes to rotate it, then once the eyes are aligned with the target, the body untwists itself from the bottom up by holding alignment of upper joints with the target. Anyways, I think we will be able to model this pretty well if we keep doing what we've started doing. For pitching the camera, it's a different story, you can basically bend your spine backwards or forwards, but there are hard limits, otherwise you would fall over.



















