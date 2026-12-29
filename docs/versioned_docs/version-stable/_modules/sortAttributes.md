### sortAttributes

Sorts attributes without changing the uncompressed size. Sorting can increase or decrease the compressed size, so check the result with your site's compression settings.

#### Options

- `true` or `'alphabetical'` sorts by name, ignoring case. The `max` preset uses this setting.
- `'frequency'` counts occurrences across the document, puts common attributes first and sorts ties alphabetically.
- `false` disables sorting, as in `safe` and `ampSafe`.

#### Example

##### alphabetical

Source:

```html
<input type="text" class="form-control" name="testInput" autofocus="" autocomplete="off" id="testId">
```

Processed:

```html
<input autocomplete="off" autofocus="" class="form-control" id="testId" name="testInput" type="text">
```

##### frequency

Source:

```html
<input type="text" class="form-control" name="testInput" id="testId">
<a id="testId" href="#" class="testClass"></a>
<img width="20" src="../images/image.png" height="40" alt="image" class="cls" id="id2">
```

Processed:

```html
<input class="form-control" id="testId" type="text" name="testInput">
<a class="testClass" id="testId" href="#"></a>
<img class="cls" id="id2" alt="image" height="40" src="../images/image.png" width="20">
```
