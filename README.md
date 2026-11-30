# security_saas

### Development Environment

* Flutter Sdk: >= 3.29.2

### Prerequisite for running app

For generating Execute required json serialization, database & dependency injection files, run below
command in root
directory of project:

```shell
dart run build_runner build -d
``` 

For generating localization files run below commands in root directory of project:

```shell
flutter pub global activate intl_utils
flutter pub global run intl_utils:generate
``` 

### Building app for release

#### Apk:

```shell
    flutter build apk --release --dart-define-from-file="config/development.json"
    flutter build apk --release --dart-define-from-file="config/production.json"
open build/app/outputs/flutter-apk/
```

#### AppBundle:

```shell
flutter build appbundle --no-shrink --dart-define-from-file="config/development.json"
flutter build appbundle --no-shrink --dart-define-from-file="config/production.json"
open build/app/outputs/bundle/release


* **iOS**:
    * Ipa: `flutter build ipa --export-options-plist=ios/ExportOptions.plist --dart-define-from-file="config/development.json"`
    * Ipa: `flutter build ipa --export-options-plist=ios/ExportOptions.plist --dart-define-from-file="config/production.json"`
```

#### Go route:
For navigation use below flow

```shell
context.push('/support:123'); /// use for pass id
GoRoute(path: 'support/:id',builder: (context, state) => SupportingScreen(title: state.pathParameters['id']),),

context.push('/support?token='abc',); /// use for pass optional data
GoRoute(path: 'support',builder: (context, state) {return PropertyDetailsView.builder(context, token: state.uri.queryParameters["token"]);},),
  
context.push('/support', extra: {}); /// use for pass object
GoRoute(path: 'support',builder: (context, state) {   
    OtpArgument args = state.extra! as OtpArgument;    
    return PropertyDetailsView.builder(context, args: args);},),
    

Use navigation like below example:    
Navigator.pushAndRemoveUntil(context, MaterialPageRoute(builder: (context) => User()), (route) => false);=> context.go('/user);
Navigator.push(context,MaterialPageRoute(builder: (context) => User()),); => context.push('/user);


Use nested route using current path:
extension BuildContextExtension on BuildContext {
  String get currentPath => GoRouter.of(this).routeInformationProvider.value.uri.path;
}
context.push('${context.currentPath}/profile')

```

#### Import:

```shell
Material package not import in Bloc, State, Event or Cubit class
```