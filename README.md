# Cloudflare R2 CLI Uploader

A Node.js command-line uploader for Cloudflare R2 built on top of `@aws-sdk/client-s3`.

## Features

- Upload a single file or an entire directory to Cloudflare R2
- Use CLI flags with `.env` fallback for omitted values
- Preserve browser-friendly MIME types on uploaded objects
- Show colored, readable terminal output with live progress updates
- Generate JSON upload reports for auditing and troubleshooting

## Requirements

- Node.js 18+
- A Cloudflare R2 bucket
- R2 API credentials with write access

## Installation

```bash
npm install
```

## Configuration

Create a `.env` file in the project root.

```env
R2_ACCOUNT_ID=your-account-id
R2_ACCESS_KEY_ID=your-access-key-id
R2_SECRET_ACCESS_KEY=your-secret-access-key
R2_BUCKET_NAME=your-bucket-name
R2_UPLOAD_PATH=./dist
R2_PREFIX=site/assets
R2_CONCURRENCY=10
R2_REPORT_DIR=./reports
R2_ENDPOINT=
```

### Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `R2_ACCOUNT_ID` | Yes | Cloudflare account ID used to build the default R2 endpoint |
| `R2_ACCESS_KEY_ID` | Yes | R2 access key ID |
| `R2_SECRET_ACCESS_KEY` | Yes | R2 secret access key |
| `R2_BUCKET_NAME` | If `--bucket` is omitted | Default destination bucket |
| `R2_UPLOAD_PATH` | If `--upload` is omitted | Default file or directory to upload |
| `R2_PREFIX` | No | Default object key prefix inside the bucket |
| `R2_CONCURRENCY` | No | Number of parallel uploads. Default: `10` |
| `R2_REPORT_DIR` | No | Directory where upload reports are saved. Default: `./reports` |
| `R2_ENDPOINT` | No | Custom S3-compatible endpoint override |

## Usage

Run the uploader directly:

```bash
node r2.js --upload <folder/file> --prefix </path> --bucket <bucketname>
```

Example:

```bash
node r2.js --upload ./public --prefix site/v1 --bucket my-r2-bucket
```

You can rely on `.env` defaults and only pass the values you want to override:

```bash
node r2.js --upload ./public
node r2.js --bucket my-r2-bucket
```

If you run `node r2.js` with no arguments, the CLI prints the help screen with usage details.

Using the npm script:

```bash
npm run cf:upload -- --upload ./public --prefix site/v1 --bucket my-r2-bucket
```

## CLI Options

| Option | Description |
| --- | --- |
| `--upload PATH` | File or directory to upload |
| `--bucket NAME` | Destination bucket name |
| `--prefix PREFIX` | Object key prefix in the bucket |
| `--concurrency NUMBER` | Parallel upload worker count |
| `--report-dir PATH` | Directory for generated JSON reports |
| `--endpoint URL` | Custom S3-compatible endpoint |

## Output

The CLI prints:

- Source details and destination configuration
- A colored live progress bar during upload
- A final summary with uploaded count, failed count, duration, and report path

Each run writes a JSON report file into the configured report directory.

## Notes

- `--prefix /assets` is normalized to `assets/`
- When uploading a directory, object keys mirror the directory structure
- Uploaded objects include a detected `ContentType` based on the source file extension
- The project uses native ES modules with `.js` files
- A non-zero exit code is returned if any file upload fails
