import spacy
nlp = spacy.load("en_core_web_sm")

nlp.add_pipe("sentencizer")

def parser(self, mebo):
    self.mebo = mebo
    
    doc = nlp(self.mebo)
    for sent in doc.sents:
        print(sent.text)