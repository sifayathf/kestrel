#[cfg(all(target_os = "windows", feature = "embed-binary"))]
const KESTREL_EXE: &[u8] = include_bytes!("../../../target/release/kestrel.exe");

#[cfg(not(all(target_os = "windows", feature = "embed-binary")))]
const KESTREL_EXE: &[u8] = &[];

#[cfg(target_os = "windows")]
mod win_install {
    use super::KESTREL_EXE;
    use std::env;
    use std::fs;
    use std::path::{Path, PathBuf};
    use std::process::Command;

    fn install_dir() -> PathBuf {
        let local_app_data = env::var("LOCALAPPDATA").unwrap_or_else(|_| ".".to_string());
        PathBuf::from(local_app_data)
            .join("Programs")
            .join("Kestrel")
    }

    fn start_menu_shortcut() -> PathBuf {
        let app_data = env::var("APPDATA").unwrap_or_else(|_| ".".to_string());
        PathBuf::from(app_data)
            .join("Microsoft")
            .join("Windows")
            .join("Start Menu")
            .join("Programs")
            .join("Kestrel Browser.lnk")
    }

    fn desktop_shortcut() -> PathBuf {
        let user_profile = env::var("USERPROFILE").unwrap_or_else(|_| ".".to_string());
        PathBuf::from(user_profile)
            .join("Desktop")
            .join("Kestrel Browser.lnk")
    }

    fn create_shortcut(target: &Path, shortcut_path: &Path) -> Result<(), String> {
        if let Some(parent) = shortcut_path.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let ps = format!(
            "$ws = New-Object -ComObject WScript.Shell; \
             $s = $ws.CreateShortcut('{}'); \
             $s.TargetPath = '{}'; \
             $s.WorkingDirectory = '{}'; \
             $s.Description = 'Kestrel Browser - Minimalist Fast Rust Browser'; \
             $s.Save()",
            shortcut_path.display().to_string().replace('\'', "''"),
            target.display().to_string().replace('\'', "''"),
            target
                .parent()
                .unwrap_or_else(|| Path::new("."))
                .display()
                .to_string()
                .replace('\'', "''")
        );
        let status = Command::new("powershell")
            .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", &ps])
            .status()
            .map_err(|e| format!("powershell failed: {e}"))?;
        if !status.success() {
            return Err("failed to create shortcut".to_string());
        }
        Ok(())
    }

    fn reg_add(key: &str, name: Option<&str>, val_type: &str, data: &str) {
        let mut args = vec!["add", key];
        if let Some(n) = name {
            args.push("/v");
            args.push(n);
        } else {
            args.push("/ve");
        }
        args.push("/t");
        args.push(val_type);
        args.push("/d");
        args.push(data);
        args.push("/f");
        let _ = Command::new("reg").args(&args).status();
    }

    pub fn install(silent: bool) -> Result<(), String> {
        if KESTREL_EXE.is_empty() {
            return Err(
                "Installer was built without embedded binary. Build with --features embed-binary."
                    .to_string(),
            );
        }

        let dir = install_dir();
        fs::create_dir_all(&dir).map_err(|e| format!("mkdir failed: {e}"))?;
        let exe_path = dir.join("kestrel.exe");
        fs::write(&exe_path, KESTREL_EXE).map_err(|e| format!("write kestrel.exe failed: {e}"))?;

        // Copy self as uninstaller
        if let Ok(self_exe) = env::current_exe() {
            let uninst_path = dir.join("uninstall.exe");
            if self_exe != uninst_path {
                let _ = fs::copy(&self_exe, &uninst_path);
            }
            let uninst_cmd = format!("\"{}\" --uninstall", uninst_path.display());
            let uninstall_key =
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\KestrelBrowser";
            reg_add(uninstall_key, Some("DisplayName"), "REG_SZ", "Kestrel Browser");
            reg_add(uninstall_key, Some("DisplayVersion"), "REG_SZ", "0.1.0");
            reg_add(
                uninstall_key,
                Some("Publisher"),
                "REG_SZ",
                "Kestrel Browser Contributors",
            );
            reg_add(
                uninstall_key,
                Some("InstallLocation"),
                "REG_SZ",
                &dir.display().to_string(),
            );
            reg_add(
                uninstall_key,
                Some("DisplayIcon"),
                "REG_SZ",
                &exe_path.display().to_string(),
            );
            reg_add(uninstall_key, Some("UninstallString"), "REG_SZ", &uninst_cmd);
            reg_add(uninstall_key, Some("NoModify"), "REG_DWORD", "1");
            reg_add(uninstall_key, Some("NoRepair"), "REG_DWORD", "1");
        }

        // Register kestrel:// URL protocol
        let proto_key = r"HKCU\Software\Classes\kestrel";
        reg_add(proto_key, None, "REG_SZ", "URL:Kestrel Browser Protocol");
        reg_add(proto_key, Some("URL Protocol"), "REG_SZ", "");
        let proto_cmd = format!("\"{}\" \"%1\"", exe_path.display());
        reg_add(
            r"HKCU\Software\Classes\kestrel\shell\open\command",
            None,
            "REG_SZ",
            &proto_cmd,
        );

        let _ = create_shortcut(&exe_path, &start_menu_shortcut());
        let _ = create_shortcut(&exe_path, &desktop_shortcut());

        if !silent {
            println!("Kestrel Browser installed successfully to {}", dir.display());
            println!("Start Menu & Desktop shortcuts created.");
            println!("Launching Kestrel Browser...");
            let _ = Command::new(&exe_path).spawn();
        }
        Ok(())
    }

    pub fn uninstall() -> Result<(), String> {
        let _ = fs::remove_file(start_menu_shortcut());
        let _ = fs::remove_file(desktop_shortcut());
        let _ = Command::new("reg")
            .args([
                "delete",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\KestrelBrowser",
                "/f",
            ])
            .status();
        let _ = Command::new("reg")
            .args(["delete", r"HKCU\Software\Classes\kestrel", "/f"])
            .status();

        let dir = install_dir();
        let exe_path = dir.join("kestrel.exe");
        let _ = fs::remove_file(&exe_path);
        println!("Kestrel Browser uninstalled from {}", dir.display());
        Ok(())
    }
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let silent = args.iter().any(|a| a == "--silent" || a == "/S");
    let do_uninstall = args.iter().any(|a| a == "--uninstall");

    #[cfg(target_os = "windows")]
    {
        let res = if do_uninstall {
            win_install::uninstall()
        } else {
            win_install::install(silent)
        };
        if let Err(e) = res {
            eprintln!("Kestrel Setup Error: {e}");
            std::process::exit(1);
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (silent, do_uninstall, KESTREL_EXE);
        println!("Use packaging/linux/install.sh to install Kestrel Browser on Linux.");
    }
}
