# Deploy RoadSetu on AWS (Mumbai, ap-south-1)

One CloudFormation stack creates everything:

- an EC2 server (t3.small, Amazon Linux 2023) that clones this repo, builds it and runs it
- a CloudFront distribution in front of it, so you get an HTTPS link (phones need HTTPS for GPS and the microphone)
- an SNS topic for approved public alerts, with an optional email subscription
- an IAM role that allows only Polly, Location (CalculateRoutes), SNS Publish on that topic, and Bedrock InvokeModel

Expected cost: about US$0.03 an hour for the server, plus a few cents for Polly, Location and Bedrock during a demo. Delete the stack when you are done.

## 1. Once: tools and account

1. Redeem your AWS credits (Billing and Cost Management, Credits). Then create a budget alarm in Billing, Budgets, for example US$10.
2. Install the AWS CLI v2 and sign in:

   ```bash
   aws configure
   ```

   Set the region to `ap-south-1`.
3. Check that Bedrock can run the model. In the Bedrock console (Mumbai), open Model access and make sure **Amazon Nova Lite** is available. If it is not, deploy with `BedrockModelId=off`: everything else still works.

## 2. Deploy

```bash
aws cloudformation deploy \
  --region ap-south-1 \
  --stack-name roadsetu \
  --template-file infra/roadsetu.yaml \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides StaffCode=CHOOSE-A-CODE AlertEmail=you@example.com
```

It takes about 10 minutes: the server builds the app and fetches the road line from Amazon Location, and CloudFront then takes a few minutes to go live. If you gave an email, confirm the subscription email from AWS.

## 3. Get the links

```bash
aws cloudformation describe-stacks --region ap-south-1 --stack-name roadsetu --query "Stacks[0].Outputs" --output table
```

Open `AppUrl`. The header shows **☁️ AWS Mumbai** when the AWS layer is live. To check which services are on, open `AppUrl/api/aws`:

```
{"on":true,"region":"ap-south-1","polly":true,"sns":true,"bedrock":true,"location":true}
```

`location: true` means the real road line was built, so **Real drive (GPS)** appears on the cab start screen.

## 4. What to show in the video

| Service | How to show it |
|---|---|
| Polly | Start a cab trip in Hindi: the voice is Polly's Kajal. |
| Location | On the cab start screen, choose **Real drive (GPS)**. Off the expressway the cab says so. On it, it shows your km and carriageway. |
| SNS | Run the foggy morning, open Setu Control, approve the 📣 public alert. The alert reaches your email, and Control shows "sent via Amazon SNS". |
| Bedrock | In Setu Control, press **Draft shift handover** and **Check fog risk**. The fog check reads live Agra and Delhi airport weather. |
| CloudFront + EC2 | Open the HTTPS link on a phone. |

## 5. Update after a new commit

```bash
aws ssm send-command --region ap-south-1 --document-name AWS-RunShellScript \
  --targets Key=tag:Name,Values=roadsetu \
  --parameters 'commands=["cd /opt/roadsetu && git pull && npm ci && npm run build -w @roadsetu/brain && npm run build -w @roadsetu/web && systemctl restart roadsetu"]'
```

## 6. Remove everything

```bash
aws cloudformation delete-stack --region ap-south-1 --stack-name roadsetu
```

## If something fails

| Problem | Fix |
|---|---|
| Stack fails at `Server` (timeout) | In the EC2 console, select the instance, choose Connect, then Session Manager, and run `sudo tail -100 /var/log/cloud-init-output.log`. |
| `location: false` | The road line was not built. Run `sudo bash -c 'cd /opt/roadsetu && AWS_REGION=ap-south-1 npm run build-road -w @roadsetu/server && systemctl restart roadsetu'`. |
| `bedrock: true` but drafts say "Written by the rules" | The model is not available to the account: see step 1.3, or redeploy with a different `BedrockModelId`. |
| No SMS on an Indian number | SMS to India needs DLT sender and template registration. Use the email subscription for the demo. |
