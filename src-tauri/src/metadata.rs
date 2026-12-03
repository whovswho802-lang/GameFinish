//! Completion estimate provider boundary.
//! HowLongToBeat does not publish a stable supported public API. Do not scrape,
//! reverse engineer private endpoints, or claim estimates were retrieved.
//! A legitimate licensed/provider implementation can implement this trait.
#[derive(Debug,Clone)] pub struct Estimates{pub main_story:f64,pub main_extras:f64,pub completionist:f64}
pub trait CompletionMetadataProvider:Send+Sync{fn lookup(&self,title:&str)->Result<Option<Estimates>,String>;fn provider_name(&self)->&'static str;}
pub struct UnconfiguredProvider;
impl CompletionMetadataProvider for UnconfiguredProvider{fn lookup(&self,_:&str)->Result<Option<Estimates>,String>{Ok(None)}fn provider_name(&self)->&'static str{"Not configured — enter estimates manually"}}
