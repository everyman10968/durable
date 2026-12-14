# Export every table of the legacy Access database to JSON (one file per table).
# Usage: powershell -File scripts/export-mdb.ps1 [-Mdb ..\DURABLE.MDB] [-Out data\mdb]
param(
  [string]$Mdb = (Join-Path $PSScriptRoot '..\..\DURABLE.MDB'),
  [string]$Out = (Join-Path $PSScriptRoot '..\data\mdb')
)
$ErrorActionPreference = 'Stop'
$Mdb = (Resolve-Path $Mdb).Path
New-Item -ItemType Directory -Force $Out | Out-Null

$conn = New-Object System.Data.Odbc.OdbcConnection("Driver={Microsoft Access Driver (*.mdb, *.accdb)};Dbq=$Mdb;ReadOnly=1;")
$conn.Open()
$tables = $conn.GetSchema('Tables') | Where-Object TABLE_TYPE -eq 'TABLE' | ForEach-Object TABLE_NAME
$index = @()
foreach ($t in $tables) {
  $cmd = $conn.CreateCommand(); $cmd.CommandText = "SELECT * FROM [$t]"
  $da = New-Object System.Data.Odbc.OdbcDataAdapter($cmd)
  $dt = New-Object System.Data.DataTable
  [void]$da.Fill($dt)
  $cols = @($dt.Columns | ForEach-Object { @{ name = $_.ColumnName; type = $_.DataType.Name } })
  $rows = foreach ($r in $dt.Rows) {
    $o = [ordered]@{}
    foreach ($c in $dt.Columns) {
      $v = $r[$c]
      if ($v -is [DBNull]) { $v = $null }
      elseif ($v -is [DateTime]) { $v = $v.ToString('yyyy-MM-dd') }
      elseif ($v -is [byte[]]) { $v = $null }
      $o[$c.ColumnName] = $v
    }
    [pscustomobject]$o
  }
  $file = "t$($index.Count).json"
  $json = [ordered]@{ table = $t; columns = $cols; rows = @($rows) } | ConvertTo-Json -Depth 5 -Compress
  [System.IO.File]::WriteAllText((Join-Path $Out $file), $json, (New-Object System.Text.UTF8Encoding $false))
  $index += [ordered]@{ table = $t; file = $file; rows = $dt.Rows.Count }
}
$conn.Close()
$idx = $index | ConvertTo-Json -Depth 3
[System.IO.File]::WriteAllText((Join-Path $Out 'index.json'), $idx, (New-Object System.Text.UTF8Encoding $false))
"Exported $($index.Count) tables to $Out"
