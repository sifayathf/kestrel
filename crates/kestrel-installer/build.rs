fn main() {
    #[cfg(windows)]
    {
        let mut res = winresource::WindowsResource::new();
        res.set_icon("../../assets/kestrel.ico");
        res.set("ProductName", "Kestrel Browser Setup");
        res.set("FileDescription", "Kestrel Browser Installer");
        if let Err(e) = res.compile() {
            println!("cargo:warning=winresource failed: {e}");
        }
    }
}
