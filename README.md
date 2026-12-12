# Hand Theremin

A theremin you play with your hands in the air, in any browser with a camera. Two people can play at once.

## How it works

- **Hand tracking:** Roboflow's `inferencejs` runs a hand-detection model (`egohands-public/9`, with `hand-gesture-ng7xi/4` as an alternative) on your device. Video frames never leave the browser.
- **The algorithm:** each detected hand becomes a theremin voice.
  - Hand height sets the pitch (2 octaves per player in Duet, 3 in Solo). Glide mode slides between notes like a real theremin. Snap mode locks to a pentatonic scale.
  - Side to side, toward the outer edge of your half, adds vibrato.
  - Distance comes from the size of the hand's box. Closer is louder and brighter. Farther is soft, breathy and slightly detuned.
- **Two players:** the screen is split. The left half plays *Ether* (sine and triangle, C4–C6) and the right half plays *Wire* (filtered sawtooth, C3–C5). If several hands are in one half, the one closest to the camera plays.
- **Fallback:** without a camera, drag on the stage with a mouse or fingers.

## Use your own Roboflow model

Train an object-detection model in Roboflow, then open the site with `?model=project-slug/version`, for example `?model=my-hands/3`. A versionless model ID such as `workspace/model-slug` also works.

## Run locally

Any static server works over `localhost` (the camera needs `localhost` or HTTPS):

```
python3 -m http.server 8000
```
