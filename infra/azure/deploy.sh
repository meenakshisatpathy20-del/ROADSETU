#!/usr/bin/env bash
# Deploys RoadSetu to one Azure VM in Central India (Pune). Needs the Azure CLI, signed in: az login
# Usage: ./deploy.sh <unique-dns-label> [staff-code]
# The site comes up at https://<label>.<region>.cloudapp.azure.com about 10 minutes later.
set -euo pipefail
LABEL=${1:?give a unique DNS label, e.g. roadsetu-demo-42}
STAFF=${2:-setu-$RANDOM}
RG=roadsetu-rg
LOC=${LOCATION:-indiasouthcentral}
SIZE=${VM_SIZE:-Standard_B4ms}   # 4 vCPU, 16 GB: the server and a 3B model on CPU (about 10 s per agent answer)
DOMAIN="$LABEL.$LOC.cloudapp.azure.com"

sed -e "s/__DOMAIN__/$DOMAIN/" -e "s/__STAFF_CODE__/$STAFF/" "$(dirname "$0")/cloud-init.yaml" > /tmp/roadsetu-cloud-init.yaml

az group create -n "$RG" -l "$LOC" -o none
az vm create -g "$RG" -n roadsetu-vm --image Ubuntu2404 --size "$SIZE" \
  --admin-username azureuser --generate-ssh-keys \
  --public-ip-sku Standard --public-ip-address-dns-name "$LABEL" \
  --custom-data /tmp/roadsetu-cloud-init.yaml -o none
az vm open-port -g "$RG" -n roadsetu-vm --port 80 --priority 1001 -o none
az vm open-port -g "$RG" -n roadsetu-vm --port 443 --priority 1002 -o none

echo "Site:        https://$DOMAIN   (ready in about 10 minutes; the model download is the slow part)"
echo "Staff code:  $STAFF   (control-room actions on the public world)"
echo "Logs:        ssh azureuser@$DOMAIN 'sudo journalctl -u roadsetu -f'"
echo "Tear down:   az group delete -n $RG --yes --no-wait"
