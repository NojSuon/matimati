//! Instagram posts for the home page, listed by hand in
//! content/instagram.toml. Nothing is fetched from Instagram.

use std::{fs, path::Path};

use serde::{Deserialize, Serialize};

/// A post, ready for the templates.
#[derive(Serialize, Clone, Default)]
pub struct Post {
    pub url: String,
    pub caption: String,
    /// Path inside static/ ("img/instagram/123.jpg"), or a full address.
    pub image: Option<String>,
    /// "YYYY-MM-DD".
    pub date: Option<String>,
    /// "image", "video" or "carousel".
    pub kind: String,
}

/// content/instagram.toml
#[derive(Deserialize, Default)]
pub struct Manual {
    #[serde(default)]
    posts: Vec<ManualPost>,
}

#[derive(Deserialize)]
struct ManualPost {
    url: String,
    #[serde(default)]
    caption: String,
    image: Option<String>,
    date: Option<String>,
}

pub fn load(root: &Path, limit: usize) -> Result<Vec<Post>, String> {
    let path = root.join("content").join("instagram.toml");
    if !path.exists() {
        return Ok(Vec::new());
    }
    let text = fs::read_to_string(&path).map_err(|e| format!("{}: {e}", path.display()))?;
    let manual: Manual = toml::from_str(&text).map_err(|e| format!("{}: {e}", path.display()))?;
    Ok(manual
        .posts
        .into_iter()
        .take(limit)
        .map(|p| Post {
            url: p.url,
            caption: p.caption,
            image: p.image,
            date: p.date,
            kind: "image".into(),
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_list() {
        let manual: Manual = toml::from_str(
            r#"posts = [{ url = "https://www.instagram.com/p/A/", caption = "Hola" }]"#,
        )
        .unwrap();
        assert_eq!(manual.posts.len(), 1);
        assert_eq!(manual.posts[0].caption, "Hola");
    }
}
