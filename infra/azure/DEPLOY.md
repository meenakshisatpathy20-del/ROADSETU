# Deploying RoadSetu on Azure

One Linux VM runs everything: the Node signal server, the language model (Qwen 2.5 1.5B through Ollama, on the same machine) and Caddy, which gets a free HTTPS certificate. Phones only allow GPS, the camera and the microphone on HTTPS, so HTTPS is not optional.

```bash
az login
./infra/azure/deploy.sh roadsetu-demo-42
```

About 10 minutes later the site is at `https://roadsetu-demo-42.centralindia.cloudapp.azure.com`. The script prints the staff code for the control room.

| Setting | Default | Change with |
|---|---|---|
| Region | Central India (Pune) | `LOCATION=southindia ./deploy.sh …` |
| VM size | Standard_B2ms (2 vCPU, 8 GB) | `VM_SIZE=Standard_B2s` for the server without the model (set `LLM=off` in the service) |
| Language model | Ollama `qwen2.5:1.5b` on the VM | `LLM_URL`, `LLM_MODEL`, `LLM_KEY` in `/etc/systemd/system/roadsetu.service` for Azure OpenAI or any OpenAI-compatible endpoint |
| Public alerts out | off | `ALERT_WEBHOOK_URL`: each approved alert is POSTed as CAP 1.2 XML (a state control room, an alert gateway) |

Without the model every feature still works: the rules write the text and answer the agent's questions.

**Cost.** A B2ms VM is roughly US$60–70 a month pay-as-you-go in Central India, a B2s without the model roughly half that; check the Azure pricing calculator for today's price. Azure for Students gives US$100 of credit with no card.

**Tear down:** `az group delete -n roadsetu-rg --yes --no-wait` deletes the VM, disk and IP.

**Update to the latest commit:**

```bash
ssh azureuser@<domain> 'cd /opt/roadsetu && sudo -u roadsetu git pull && sudo -u roadsetu npm ci && sudo -u roadsetu npm run build -w @roadsetu/brain && sudo -u roadsetu npm run build -w @roadsetu/web && sudo systemctl restart roadsetu'
```
