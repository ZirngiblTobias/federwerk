# Set up AI help

[Deutsche Fassung](../de/ai.md)

The AI help is somebody to talk to about your plan. It speaks in the role of a character, collects ideas for a scene, suggests empty fields, reads the text of a scene, checks the plot and answers questions about the project. It does not write your novel and takes over nothing without your click. It answers in the language in which you use Federwerk.

It is off until you enter a provider. Everything else works just as well without it.

## Entering a provider

**In the program:** settings, “AI help”. Choose a provider, enter key and model, save. The values are the same as below. If [Ollama](https://ollama.com) runs on the same computer, choose “OpenAI, Azure or a model on your own hardware” and enter `http://localhost:11434/v1` as the address; you do not need a key then.

**On the server:** put one of these blocks into `.env` and then run `docker compose up -d`.

**Anthropic (Claude)**

```env
AI_PROVIDER=anthropic
AI_API_KEY=…
AI_MODEL=claude-sonnet-5-6
```

You create the key in the [Claude Console](https://platform.claude.com). If you leave `AI_MODEL` empty, Federwerk uses `claude-sonnet-5-6`.

**OpenAI**

```env
AI_PROVIDER=openai
AI_API_KEY=…
AI_MODEL=name of the model
```

**Azure**

```env
AI_PROVIDER=openai
AI_API_KEY=…
AI_BASE_URL=https://NAME.openai.azure.com/openai/v1
AI_MODEL=name of your deployment
```

**Your own hardware with Ollama**

```env
AI_PROVIDER=openai
AI_BASE_URL=http://host.docker.internal:11434/v1
AI_MODEL=name from "ollama list"
```

`host.docker.internal` is the computer on which Docker runs. If Ollama is on another one, enter that one's address. You have to set two things in Ollama, or it will not answer or will forget the beginning of the question. The second one also applies to the program:

- `OLLAMA_HOST=0.0.0.0`, so that it accepts requests from the container. Make sure that port 11434 cannot be reached from the internet.
- `OLLAMA_CONTEXT_LENGTH=32768`, because the overview of a large project is long.

LM Studio, llama.cpp, vLLM and other programs that understand OpenAI's format work the same way. Small models do not always keep to the form that is asked for; Federwerk then says that the answer was not usable.

## Turning it on in a project

Even with a provider entered, Federwerk sends nothing until the person who owns a project agrees at the first click on an AI button. The question says which service will be asked. After that, everybody who writes along can use it. Whoever only reads cannot.

In the settings, everybody can hide the AI buttons for themselves altogether.

## What is sent

Only when somebody asks something, and only to the service that was entered:

| Feature | What it sends |
|---|---|
| Talking to a character | their sheet, their relationships, the scenes up to the chosen point, your conversation |
| Ideas for a scene, empty fields, checking the plot, questions | an overview of the project: characters, places, relationships, summaries of the scenes |
| Reading the text | the text of this one scene, plus the names of characters and places |

The key stays on the server and never reaches a browser. In the program it is in your data folder, encrypted. What the provider does with the data is up to its terms. If you do not want that, use a model on your own hardware.

## Keeping an eye on the costs

Even with a very large project, a question usually stays below 90,000 characters, roughly 30,000 tokens. Federwerk refuses more than 200,000 characters. An answer has at most 8,000 tokens. Each person can ask 60 questions per hour; on the server you change that with `AI_PER_HOUR`. Also set a spending limit with your provider.

## If something is stuck

| Message | Solution |
|---|---|
| No AI buttons to be seen | No provider has been entered, the key is missing for Anthropic, or the model for the others. Or the buttons are hidden in the settings |
| “The AI service rejects the stored key” | The key is wrong, expired or not allowed to use this model |
| “The AI service does not know the model …” | Check the name of the model. With Azure, the name of the deployment counts |
| “The AI service cannot be reached” | Check the address. With Ollama behind Docker, `OLLAMA_HOST=0.0.0.0` is usually missing |
| “The AI service is busy right now, or the credit is used up” | Look at your provider's page |
| “The AI took too long” | Federwerk gives up after four minutes. A smaller model or faster hardware helps |
