# Change nothing: send the draft that sounds most like the mill itself.
while is_open():
    story = next_story()
    send(story, max(story.drafts, key=lambda d: d.usual))
