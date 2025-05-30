sealed class CommonListEvent {}

final class InitializeList extends CommonListEvent {
  final List<String> data;
  final String? selectedItem;
  final List<String>? multipleSelectedItems;

  InitializeList(this.data, this.selectedItem, this.multipleSelectedItems);
}

final class SearchTextChanged extends CommonListEvent {
  final String query;

  SearchTextChanged(this.query);
}

final class SelectItem extends CommonListEvent {
  final String item;
  final bool isMultiSelect;

  SelectItem(this.item, {this.isMultiSelect = false});
}
