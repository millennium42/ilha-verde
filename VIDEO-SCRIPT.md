# Ilha Verde — 90-second recording script

Record the [live English demo](https://millennium42.github.io/ilha-verde/jury.html), at browser zoom 100%. Use a new tab so the first switch starts open. The suggested text is English so the same recording can go to the Relate judging panel. No login or external API key is required.

| Time | On screen | Suggested narration |
|---|---|---|
| 0–16 s | **Restore a route**, before clicking | “Can a port get power without using its main feeder? Ilha Verde is a teaching simulator. Right now, the port’s feeder is open, so Relate finds no path to the dock. The dispatch model shows zero kilowatts delivered.” |
| 16–38 s | Click **Close the village-to-port switch**. Point to the route, then delivered power. | “Closing the connection from North Village changes the graph, not the main feeder. Relate now returns a path from the battery through the main bus, North Village and East Port. The separate dispatch model finds enough power to deliver half a kilowatt to the dock.” |
| 38–56 s | Open **Check the power limit**. Raise the inverter limit. | “A connected load can still be off. The workshop has a valid path, but it needs four kilowatts and the smaller inverter has only one left. Increase its limit and the workshop comes on without changing the graph.” |
| 56–73 s | Open **Check autonomy**. Use the 2 kWh battery. | “Power is not stored energy. The two critical loads draw two kilowatts. Four kilowatt-hours sustain both for two hours. Cut that energy in half and the time drops to one hour.” |
| 73–90 s | Open the full map and click **Ver tudo**, then show **Aula**. | “Students can try the same ideas on forty-seven nodes, with switches they can operate directly. Relate runs locally in WebAssembly and the public repository includes an inspectable graph file. This models connectivity and simple energy dispatch, not AC power flow.” |

Before publishing, open the recording in a signed-out browser and verify the audio, captions and links. Declare significant AI assistance in the submission.
