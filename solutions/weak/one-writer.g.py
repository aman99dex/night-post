# A plain list that both classes can see. Real cores have no such thing.
queue = []
class Writer:
    def send(self, m):
        queue.append(m); return True
class Reader:
    def receive(self): return queue.pop(0) if queue else None
