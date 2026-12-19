param([ValidateSet('initialize','read','write')][string]$Action, [Parameter(Mandatory=$true)][string]$Root)
$ErrorActionPreference = 'Stop'
$expected = [IO.Path]::GetFullPath([IO.Path]::Combine($env:LOCALAPPDATA, 'PatawiCypress', 'mysql-3308'))
if ([IO.Path]::GetFullPath($Root) -ne $expected) { throw 'Unsafe private directory' }
$file = [IO.Path]::Combine($Root, 'credentials.clixml')
if ($Action -eq 'initialize') {
    if (Test-Path -LiteralPath $Root) { throw 'Directory already exists' }
    [IO.Directory]::CreateDirectory($Root) | Out-Null
    $acl = New-Object System.Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true, $false)
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl.SetOwner($sid)
    foreach ($account in @($sid, (New-Object Security.Principal.SecurityIdentifier('S-1-5-18')))) {
        $rule = New-Object Security.AccessControl.FileSystemAccessRule($account, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
        $acl.AddAccessRule($rule)
    }
    Set-Acl -LiteralPath $Root -AclObject $acl
} elseif ($Action -eq 'write') {
    if (Test-Path -LiteralPath $file) { throw 'Vault already exists' }
    $inputText = [Console]::In.ReadToEnd()
    $inputText | ConvertTo-SecureString -AsPlainText -Force | Export-Clixml -LiteralPath $file
} else {
    $secure = Import-Clixml -LiteralPath $file
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { [Console]::Out.Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
