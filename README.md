# mwdb-plugin-analyzers

[mwdb-core](https://github.com/CERT-Polska/mwdb-core) plugin that brings **on-demand sandbox analysis** to MWDB via the [Karton](https://github.com/CERT-Polska/karton) pipeline.

It integrates two analyzers:

- [Recorded Future Sandbox (Triage)](https://tria.ge/) - via [karton-triage](https://github.com/CERT-Polska/karton-triage)
- [JoeSandbox](https://www.joesandbox.com/) - via [karton-joesandbox](https://github.com/CERT-Polska/karton-joesandbox)

This plugin can also serve as a reference implementation for integrating other analysis backends with MWDB.

![Analysis example](docs/attribute-preview.png)

## Requirements

- **mwdb-core >= 2.16.0** with plugins enabled, configured and running
  (see the [setup guide](https://mwdb.readthedocs.io/en/latest/setup-and-configuration.html)).
- A working **[Karton](https://github.com/CERT-Polska/karton) instance** (backend, S3/Redis).
- Karton services on the pipeline side:
  - [karton-triage](https://github.com/CERT-Polska/karton-triage) and/or
    [karton-joesandbox](https://github.com/CERT-Polska/karton-joesandbox)
  - [karton-mwdb-reporter](https://github.com/CERT-Polska/karton-mwdb-reporter) —
    delivers the results back to MWDB
- API credentials for the sandboxes you want to use (see worker repositories)
- For JoeSandbox in-app report viewing: an **S3 bucket** shared with the
  karton-joesandbox Karton service, reachable from MWDB

> [!NOTE]
> Triage can be used on its own - no `[joesandbox]` configuration is needed.
> The JoeSandbox features (quota info, in-app report viewing) will simply
> return errors until configured.

## Installation

The plugin incorporates **web plugin** in React, that needs to be built into 
the MWDB web application.

If you're not familiar with mwdb-core plugin mechanisms, start with the
[Integration guide](https://mwdb.readthedocs.io/en/latest/integration-guide.html).

### 1. Backend

Clone the repository into your local plugins folder, under an importable name:

```shell
$ git clone https://github.com/CERT-Polska/mwdb-plugin-analyzers.git mwdb_plugin_analyzers
```

Then enable it in `mwdb.ini`:

```diff
 [mwdb]
 ...
+plugins = mwdb_plugin_analyzers
+local_plugins_folder = /opt/mwdb/plugins
```

If you prefer autodiscovery instead of listing the plugin explicitly, set
`local_plugins_autodiscover = 1` (this is the default in the official Docker image,
where plugins live in `/app/plugins`).

Start mwdb-core and confirm that the plugin has been loaded:

```
$ mwdb-core run
...
INFO  [mwdb.application] Loaded plugin 'mwdb_plugin_analyzers'
```

> [!TIP]
> To build a customized Docker image instead, follow the
> [Building customized images](https://mwdb.readthedocs.io/en/latest/integration-guide.html#building-customized-images)
> instructions and copy contents of this repository to `/app/plugins/mwdb_plugin_analyzers`.

### 2. Web

The frontend part has to be built into the MWDB web application.
How to do that is described in the
[Web plugins: getting started](https://mwdb.readthedocs.io/en/latest/integration-guide.html#web-plugins-getting-started)
chapter of the Integration guide - in short: install the plugin package alongside
`mwdb-web-source` and rebuild the application:

```shell
$ npm install ./mwdb_plugin_analyzers && npm run build
```

### 3. Configuration

Plugins are configured in `mwdb.ini` (or environment variables, using the
`<SECTION>_<KEY>` naming scheme). Apart from the `[mwdb]` and `[karton]` sections
used by mwdb-core itself, the plugin requires a `[joesandbox]` section:

```ini
[mwdb]
# ... your existing mwdb-core configuration ...
plugins = mwdb_plugin_analyzers
local_plugins_folder = /opt/mwdb/plugins

[karton]
# Path to the karton.ini used by this MWDB instance and its Karton services.
# Must exist and contain a working Karton backend configuration
# (same file as the one used by the workers).
config_path = /etc/karton/karton.ini

[joesandbox]
# JoeSandbox API - used by the account quota endpoint
apiurl = https://joesandbox.com/api
apikey = <your JoeSandbox API key>

# S3 storage where karton-joesandbox uploads the reports.
# Keep in sync with the worker's [joesandbox] section in karton.ini!
s3_address = https://s3.example.com
s3_bucket = mwdb-joesandbox
s3_access_key = <access key>
s3_secret_key = <secret key>
```

The equivalent environment variables (e.g. for container deployments) are:
`JOESANDBOX_APIURL`, `JOESANDBOX_APIKEY`, `JOESANDBOX_S3_ADDRESS`,
`JOESANDBOX_S3_ACCESS_KEY`, `JOESANDBOX_S3_SECRET_KEY`, `JOESANDBOX_S3_BUCKET`.

The Triage analyzer needs no MWDB-side configuration - the Triage API credentials
are configured in the worker's `karton.ini` (`[triage] api_key`).

### 4. Attribute definitions

Attributes are only stored if their keys are defined first, so make sure that all
four keys used by this integration exist. In the MWDB UI, go to
**Admin -> Attributes**, create the following definitions and adjust their
access permissions (e.g. *Everyone* can read, your analysts' groups can set):

| Key                  | Written by            | Purpose                                 |
| -------------------- | --------------------- | --------------------------------------- |
| `triage-submission`  | plugin (on submit)    | Latest Triage analysis ID (karton uid)  |
| `triage`             | worker (via reporter) | Triage analysis results                 |
| `joesandbox`         | plugin (on submit)    | Latest JoeSandbox analysis ID           |
| `joesandbox-results` | worker (via reporter) | JoeSandbox analysis results             |

Then set up the rich rendering templates: open the `triage` definition,
click **Edit** next to the *Rich template* field and paste the contents of
[`rich_attributes/triage.mustache`](rich_attributes/triage.mustache).
Repeat for `joesandbox-results` with
[`rich_attributes/joesandbox-results.mustache`](rich_attributes/joesandbox-results.mustache).

![Rich attribute setting example](docs/rich-attribute-setting.png)

### 5. Access control

Grant the `analyzers_access` capability ("Access to external analyzers") to the
groups that should be able to use the analyzers card and the plugin API endpoints.
Use **Admin -> Access control** panel for that.

### 6. Karton workers

The last piece of the puzzle are the workers that do the actual analysis:

- [karton-triage](https://github.com/CERT-Polska/karton-triage):

  ```shell
  $ pip install karton-triage
  $ karton-triage
  ```

  with `karton.ini` containing a `[triage]` section (your Triage API key).

- [karton-joesandbox](https://github.com/CERT-Polska/karton-joesandbox):

  ```shell
  $ pip install karton-joesandbox
  $ karton-joesandbox
  ```

  with `karton.ini` containing a `[joesandbox]` section (API credentials and the same
  S3 settings as configured for the plugin). The worker uploads reports to S3
  under `<first-4-chars>/<analysis-id>/name>` (e.g. `a/b/c/d/<analysis-id>/report.html`)
  and the plugin downloads them from there when you request a report.

- [karton-mwdb-reporter](https://github.com/CERT-Polska/karton-mwdb-reporter) - configured with
  MWDB API credentials, following the
  [Karton integration guide](https://mwdb.readthedocs.io/en/latest/karton-guide.html).
  Its MWDB account needs to be able to set the result attributes
  (`adding_all_attributes` capability is the simplest option).

## Using the API

All endpoints require the `analyzers_access` capability. `{identifier}` is the file's
MD5, SHA1, SHA256 or SHA512 digest - the same identifiers MWDB uses everywhere else.

| Endpoint                                           | Method | Description                                  |
| -------------------------------------------------- | ------ | -------------------------------------------- |
| `/api/analyzers/triage/file/<identifier>`          | `GET`  | Latest Triage analysis: result + status     |
| `/api/analyzers/triage/file/<identifier>`          | `POST` | Submit file for Triage analysis             |
| `/api/analyzers/joesandbox/file/<identifier>`      | `GET`  | Latest JoeSandbox analysis: result + status  |
| `/api/analyzers/joesandbox/file/<identifier>`      | `POST` | Submit file for JoeSandbox analysis          |
| `/api/analyzers/joesandbox/report/<analyzer_id>`   | `GET`  | HTML report fetched from S3                  |
| `/api/analyzers/joesandbox/info`                   | `GET`  | JoeSandbox account info (quota)             |

Examples:

```shell
# Submit a sample for Triage analysis
$ curl -X POST https://<mwdb>/api/analyzers/triage/file/feedface... \
    -H "Authorization: Bearer <session token>"
{"karton_id": "4f4c955f-...", "status": "pending"}

# Check the status / get the results
$ curl https://<mwdb>/api/analyzers/triage/file/feedface... \
    -H "Authorization: Bearer <session token>"
{"karton_id": "4f4c955f-...", "status": "running"}
```

Possible status values:

- after `POST`: `pending`
- while workers are running: `running`
- if a worker crashed: `crashed`
- when the results attribute is already in MWDB: `finished` - the response is then
  extended with the full analysis result (its schema is defined by the workers, see
  [karton-triage](https://github.com/CERT-Polska/karton-triage) documentation)

`GET` returns `404 No analysis found` if the file has never been analyzed.

> [!IMPORTANT]
> The endpoints are **not available for API key authentication** - mwdb-core
> enforces a default-deny policy for API keys on plugin endpoints. Use a browser
> session or a bearer session token (e.g. one issued by `POST /api/auth/login`).

## Development

To hack on this plugin, set up a local mwdb-core development environment
(see [MWDB docs](https://mwdb.readthedocs.io/en/latest/)) and drop the plugin into
its plugins directory - backend plugins are loaded in runtime without rebuilding
anything.

Useful documentation for MWDB plugins:

- [Integration guide](https://mwdb.readthedocs.io/en/latest/integration-guide.html) -
  how plugins are loaded, available extension points
- [Rich attributes guide](https://mwdb.readthedocs.io/en/latest/rich-attributes-guide.html) -
  mustache templates, lambdas, template language reference
- [Karton integration guide](https://mwdb.readthedocs.io/en/latest/karton-guide.html) -
  how MWDB plays with the Karton pipeline

Extension points used by this plugin: `routes`, `capabilities`,
`showObjectMainBoxAfter`, `showObjectLeftColumnReplace`, `attributesListBefore`,
`attributeRenderers` and `mustacheExtensions`.

## License

This project is licensed under the [BSD 3-Clause license](LICENSE),
Copyright (c) CERT Polska.

<img width="1920" height="428" alt="image" src="https://github.com/user-attachments/assets/75d8d392-8f05-46af-a507-8919d75d3292" />
