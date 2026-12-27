from lab import check

check(explain='The check writes a manifest into a bytes.Buffer, into a Stamper and into a pipe that breaks. All three have\n'
              '    Write(p []byte) (int, error)\n'
              'but none of them is a file. Which type should WriteManifest ask for?',
      well='Paper, buffer, pipe or a stamp in between: the manifest does not care.')
